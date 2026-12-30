# Operação e implantação dos controles de segurança

## Diagnóstico e estado real

O ItemHub é um frontend React/Vite na Vercel, usa Firebase Auth/Firestore e possui API Java/Spring Boot. Firestore nega gravações sensíveis diretas do cliente; a API Java verifica ID tokens com revogação, RBAC, validação de DTOs, rate limit e auditoria. Uploads de imagem de publicações foram removidos; objetos e regras de Storage existentes permanecem sem alterações para revisão manual. As configurações deste PR acrescentam CI/CodeQL/Gitleaks, MFA TOTP administrável, validação App Check configurável no backend, reautenticação recente para ações críticas, CSP Report-Only, archive imutável acionado por evento e rotinas/documentação de continuidade.

**Nada foi ativado remotamente.** Enforce de App Check/MFA, bucket com retenção travada, PITR, alertas, branch protection e domínio de segurança exigem configuração no Firebase, Google Cloud, Vercel ou GitHub.

## CI/CD e GitHub

1. Adicione o secret `NVD_API_KEY` no repositório ou ambiente protegido; sem ele, o Dependency-Check pode ser limitado pelo NVD e atrasar/falhar.
2. Em **Settings → Rules → Rulesets**, crie regras para `main`: exigir PR, pelo menos uma aprovação (a conta proprietária precisa de outro revisor), exigir os checks `Secret scanning`, `Frontend, Rules, and dependency checks`, `Java API and dependency checks`, `Audit archive function` e CodeQL, exigir commits assinados quando todos os contribuidores tiverem chaves configuradas, bloquear force-push e exclusão.
3. Ative reporte privado de vulnerabilidades do GitHub e revise os alerts CodeQL/Dependabot.
4. Instale o hook local: `python -m pip install pre-commit`; no repositório, rode `pre-commit install`. Use `pre-commit run --all-files` antes do primeiro merge.
5. Se o scanner encontrar falso positivo, não inclua arquivos inteiros em allowlist: revise o achado e adicione só o fingerprint exato em `.gitleaks.toml`.
6. Proteja deploys da Vercel por ambiente/PR. Não crie pipeline de deploy com credenciais de longa duração; prefira OIDC/Workload Identity Federation quando disponível.

## MFA TOTP e reautenticação

O cliente implementa inscrição TOTP e desafio de login via Firebase Auth. O backend aceita administrador somente quando habilitado e o ID token autenticou com segundo fator `totp`; o documento protegido `system/security-config` controla leituras administrativas nas Rules. Os defaults estão em modo desabilitado para permitir migração sem bloquear os administradores atuais.

1. Confirme suporte/pricing do Firebase Authentication with Identity Platform no projeto e habilite TOTP como fator permitido.
2. Publique frontend e backend mantendo `VITE_ADMIN_MFA_REQUIRED=false` e `FIREBASE_ADMIN_MFA_REQUIRED=false`; publique as Rules atualizadas, que não exigem TOTP enquanto `system/security-config` não disser o contrário.
3. Cada administrador acessa `/security/mfa`, registra a chave secreta em um autenticador e confirma um OTP. A chave exibida é um segredo de inscrição: não a envie por e-mail, chat ou screenshot.
4. Saia e entre novamente, confirme que o login solicita o código e teste pelo menos uma conta de contingência.
5. Só depois de todos os administradores confirmarem acesso, grave pelo Admin SDK o documento `system/security-config` com `requireAdminTotp: true`, configure `FIREBASE_ADMIN_MFA_REQUIRED=true` no Cloud Run e `VITE_ADMIN_MFA_REQUIRED=true` na Vercel, e publique novamente o frontend.
6. O Firebase não oferece códigos de recuperação TOTP por este fluxo; mantenha métodos oficiais de recuperação de conta e mais de um administrador ativo. Não invente ou armazene códigos de recuperação próprios.
7. O backend exige `auth_time` de no máximo cinco minutos para alterações de papel, aprovação/bloqueio/remoção, administração, auditoria exportada e relatórios. Quando expirar, a API responde 403 `reauthentication_required`; o operador deve entrar novamente e repetir a ação. A API sempre verifica a atualidade no servidor.

Exemplo de ativação do documento com ADC em Cloud Shell confiável (substitua o project ID; não use uma chave de service account local):

```js
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

initializeApp({ credential: applicationDefault(), projectId: "SEU_PROJECT_ID" });
await getFirestore().doc("system/security-config").set({
  requireAdminTotp: true,
  updatedAt: new Date().toISOString()
}, { merge: true });
```

Confirme o registro e mantenha fora do cliente qualquer permissão de escrita em `system/security-config`.

## Firebase App Check

1. Registre todos os apps Web no Firebase App Check e configure a chave reCAPTCHA v3 usada por `VITE_FIREBASE_APPCHECK_SITE_KEY`.
2. Distribua o frontend com App Check ativo e observe a distribuição de requisições legítimas no Console Firebase, inicialmente sem enforcement.
3. No Cloud Run, conceda à service account de runtime a função **Firebase App Check Token Verifier**. O backend verifica `X-Firebase-AppCheck`; `FIREBASE_APP_CHECK_MODE=monitor` aceita tokens ausentes/inválidos com contagem de log limitada, `enforce` responde 401, e `off` desativa a verificação.
4. Observe tráfego de navegador, integrações e clientes móveis por um período operacional; depois habilite enforcement individualmente para Auth, Firestore, Realtime Database e Storage no Console. Faça isso separadamente da API Java.
5. Só então defina `FIREBASE_APP_CHECK_MODE=enforce`. Tokens de depuração são apenas para desenvolvimento e nunca devem ser promovidos a produção.

## CSP, cabeçalhos e código cliente

`vercel.json` entrega `Content-Security-Policy` em enforcement e mantém `Content-Security-Policy-Report-Only` como fallback de observação, ambas relatando em `/api/csp-report`. O endpoint limita payloads a 8 KiB, aceita os formatos CSP/Reporting API, registra apenas diretivas e origens e não guarda URLs com query string. Fontes foram hospedadas localmente; Vite já gera build sem source maps públicos. HSTS evita `preload` por enquanto porque a propriedade e todos os subdomínios ainda precisam ser confirmados.

- Inspecione as violações em **Vercel → Logs** e classifique origem/diretiva antes de alterar a política.
- `style-src` autoriza `'unsafe-inline'` porque Framer Motion aplica estilos inline e Tailwind/Vite usa estilos gerados em tempo de execução. Não há `unsafe-eval`.
- Antes de remover o fallback Report-Only, teste login Google, App Check, gráficos, PDF e tema em produção.
- Scripts dinâmicos geridos pelos SDKs Firebase/reCAPTCHA não são tags CDN estáticas onde seja possível aplicar SRI. Não acrescente tags externas sem revisar CSP/SRI.
- Trusted Types ainda não foi ativado; valide compatibilidade com Firebase, geração de PDF e bibliotecas antes de impor.

## Backups Firestore e recuperação

PITR e backups gerenciados precisam de billing/Firestore configurados e não foram provisionados neste repositório. O PITR mantém versões por sete dias. Backups gerenciados suportam programação diária/semanal e retenção máxima documentada de 14 semanas; mantenha também exportação para outro projeto/região para proteção contra comprometimento do projeto original.

Habilite PITR e um backup diário (retenção exemplo de 35 dias):

```powershell
gcloud firestore databases update --project=PROJECT_ID --database="(default)" --enable-pitr
gcloud firestore backups schedules create --project=PROJECT_ID --database="(default)" --recurrence=daily --retention=35d
```

Crie um bucket de backup em projeto separado, preferencialmente região diferente, com IAM restrito, versionamento/retention e criptografia; conceda ao Firestore service agent do projeto fonte apenas as permissões necessárias para exportar. Uma cópia exportada não é um snapshot transacional se não for solicitada com `--snapshot-time`.

Exportação manual verificada:

```powershell
.\scripts\firestore-export.ps1 -ProjectId PROJECT_ID -BackupBucketUri gs://BACKUP_BUCKET
```

Configure um Cloud Run Job com identidade dedicada para executar essa exportação diária e Cloud Scheduler para invocá-lo; monitore falhas e armazene logs fora do projeto de origem. Teste o script mensalmente e faça um restore em banco de recuperação.

Clone PITR para um novo banco (nunca para `(default)`):

```powershell
.\scripts\firestore-restore-pitr.ps1 -ProjectId PROJECT_ID -SnapshotTime 2026-12-08T12:30:00Z -DestinationDatabase itemhub-recovery-20261208
```

Esse script pede confirmação literal, exige horário em minuto inteiro e cria um database novo. Para restaurar um backup gerenciado em projeto/região de destino, use `gcloud firestore databases restore --source-backup=projects/SOURCE/locations/LOCATION/backups/BACKUP_ID --destination-database=NEW_DATABASE --project=DESTINATION`; valide primeiro em ambiente isolado e siga as limitações de localização do backup.

## Arquivo imutável de auditoria

`functions/src/index.js` arquiva eventos `auditLogs/{auditId}` em objeto determinístico `audit/<id>.json`, usando precondição de geração para evitar sobrescrita. Erros de armazenamento são propagados para retry; repetição após sucesso é idempotente.

1. Crie um bucket dedicado em um projeto de segurança separado. Use uma retenção aprovada pela organização (exemplo inicial: 365 dias) e teste a escrita antes de travar a política.
2. Bloquear uma política de retenção do Cloud Storage é irreversível e impede reduzir/remover a retenção até os objetos expirarem. Faça aprovação formal antes do lock.
3. Conceda à service account da função apenas `Storage Object Creator` no bucket; mantenha administradores do app sem permissão de apagar objetos. Restrinja administradores do projeto de arquivo a um grupo distinto.
4. Configure `AUDIT_ARCHIVE_BUCKET` e `FUNCTION_REGION` no ambiente Functions (arquivo `.env.<project-id>` ignorado pelo Git), instale dependências com `npm ci --prefix functions`, rode `npm --prefix functions test` e publique `firebase deploy --only functions:archiveAuditLog`.
5. Crie alertas para falha/retry da função e reconcilie diariamente a contagem de `auditLogs` com objetos arquivados. O trigger é eventual, não uma transação atômica entre Firestore e Storage.

## Dados, LGPD e minimização

| Dado | Local/finalidade | Retenção proposta (decisão do controlador) |
|---|---|---|
| UID, e-mail, nome, papel, status e datas de acesso | Firebase Auth/`users`; identidade, autorização e suporte | Enquanto a conta estiver ativa; remover/desabilitar após solicitação/encerramento conforme obrigações e necessidade de auditoria |
| Publicações, categorias, quantidades e fornecedor | Firestore; inventário | Enquanto necessário ao negócio; preço/imagem legados podem permanecer em Firestore/Storage até revisão manual da retenção |
| Solicitações de acesso/notificações | Firestore; aprovação e comunicação | Encerrar após decisão; reter somente o necessário para contestação/auditoria |
| Auditoria (UID/nome, ação, recurso, diff, IP, user-agent, UTC) | Firestore e arquivo GCS imutável; segurança e responsabilização | Definir com jurídico/privacidade; proposta inicial de 365 dias; anonimizar quando legalmente possível |
| Histórico da calculadora | Subcoleção do usuário; sincronização de dispositivo | Proposta de 90 dias ou exclusão pelo titular, se não houver necessidade superior |
| Logs técnicos, App Check e CSP | Vercel/Cloud Logging; diagnóstico | Aplicar menor janela permitida pelo plano e política; não registrar tokens nem URLs completas |

O responsável por privacidade deve aprovar finalidades, bases legais, prazos e exceções. Forneça canal privado para acesso/correção/exclusão/portabilidade; verifique identidade, pesquise Firestore/Storage, avalie retenção legal, minimize/anonimize o que puder, registre a decisão e responda no prazo aplicável. Nenhuma rotina automática de exclusão foi ativada sem essa decisão. Criptografia por campo não foi adicionada: os dados encontrados não justificam custo/risco de gestão de chaves distinto da criptografia padrão em repouso e no transporte.

## Alertas e dashboard

No Google Cloud Monitoring/Logging, configure notificações para uma lista de plantão e um dashboard privado. Use condições iniciais ajustadas à linha de base do projeto:

- Cloud Run: elevação sustentada de 401/403/429 ou 5xx, latência e instâncias; acompanhe logs HTTP por `httpRequest.status`.
- App Check: mensagens estruturadas `Firebase App Check token missing/invalid`; alerte em `enforce` para aumento de 401.
- API/autorização: falhas de `AUTHORIZATION_DENIED` na coleção de auditoria e eventos `ROLE_CHANGE`, `BLOCK`, `USER_REMOVAL`, `EXPORT`; monitore também mudanças fora da janela/conta administrativa habitual.
- Arquivamento: logs `Archived immutable audit record`, exceções da função, retries e diferença de contagem entre Firestore e bucket.
- Firebase: leituras/escritas e utilização de quotas por serviço; limiar baseado em aumento sobre baseline semanal, não em valor arbitrário.
- Vercel: picos de erros/requests em `/api/csp-report`; mantenha a coleta sanitizada e uma política de retenção mínima.
- Billing: crie budgets com alertas em 50%, 80% e 100% do orçamento e alertas de quota. Budget alerta, não limita automaticamente a cobrança.

Para o dashboard, crie painéis de Logs Explorer/Cloud Monitoring com séries de status HTTP, uso Firestore, falhas App Check, violações CSP, ações administrativas e erros de archive. Use filtros de log estruturado e não inclua e-mails, IPs, tokens ou conteúdo de payload nos widgets. Estabeleça contatos de notificação e teste cada alerta.

## Roteiro de testes manuais

1. Anônimo: ler itens, perfis e auditoria deve falhar; o endpoint API sem bearer deve responder 401.
2. Visualizador: consultar apenas recursos permitidos; tentar criar/editar/excluir e abrir admin/auditoria deve falhar na API e UI.
3. USER/MODERATOR: conferir limite de CRUD/taxonomia previsto no papel e negar administração.
4. ADMIN: antes do rollout TOTP, validar caminho de inscrição; depois, confirmar que API/Rules negam auditoria/admin sem TOTP e aceitam após login com código.
5. Admin: após `auth_time` > 5 minutos, alteração de papel, aprovação/bloqueio, remoção, exportação e relatório devem responder 403 `reauthentication_required`; fazer login de novo e repetir.
6. Injetar HTML/script em nome/descrição e verificar que conteúdo é tratado como texto, sem execução.
7. Confirmar que a API não expõe mais endpoint de upload de imagem e que objetos legados não são apagados pela aplicação.
8. Repetir chamadas até rate limit: confirmar 429 e `Retry-After`, sem registrar bearer token.
9. Enviar App Check ausente, inválido e válido; em `monitor`, verificar aceitação/contadores; em `enforce`, só token válido deve seguir.
10. Tentar contornar regras pelo SDK direto, alterar papel próprio, escrever auditoria ou incluir um campo desconhecido; confirmar negação no Emulator/produção de teste. Os quatro nomes legados de preço/imagem são ignorados pela API de itens.
11. Verificar CSP Report-Only no login Google, gráficos, PDF e modo escuro; solucionar violações antes de promover a bloqueio.
12. Confirmar criação do objeto imutável e repetição idempotente; simular recuperação em banco novo sem apontar tráfego de produção.

Faça os testes com usuários de teste, nunca com dados pessoais reais.

## OWASP Top 10 — mapeamento e pendências

| Categoria | Controles presentes neste repositório | Estado/pendência |
|---|---|---|
| A01 Broken Access Control | Rules e RBAC servidor, guards, status de conta, checagem de recursos e testes | MFA e regra administrativa só entram em enforce após rollout manual; validar IAM Admin SDK |
| A02 Cryptographic Failures | HTTPS/HSTS, tokens Firebase, secrets fora do código | Confirmar HTTPS, secret manager, retenção e localização das cópias |
| A03 Injection | DTO validation, unknown JSON fields, limites, sem sinks `innerHTML` identificados | Testar campos reais; XSS depende do contexto de renderização |
| A04 Insecure Design | Menor privilégio, rate limit, auditoria e reauth por `auth_time` | Rate limit atual é por instância; adotar store distribuído/Cloud Armor para escala |
| A05 Security Misconfiguration | CORS explícito, headers, CSP Report-Only, defaults configuráveis | CSP deve ser promovida só após observação; HSTS preload e App Check precisam decisão |
| A06 Vulnerable and Outdated Components | npm audit, Maven Dependency-Check, Dependabot agrupado | Atualizar alertas continuamente e configurar `NVD_API_KEY` |
| A07 Identification and Authentication Failures | Firebase token revocation, TOTP client/server, expiração por inatividade | Ativar Identity Platform/MFA, configuração de produção, monitorar recuperação de conta |
| A08 Software and Data Integrity Failures | Actions por SHA, CodeQL, Gitleaks, testes de Rules, archive com precondição | Branch rules e review são configuração manual |
| A09 Security Logging and Monitoring Failures | Auditoria Firestore append-only, trigger de archive, report CSP | Implantar bucket/trigger/alertas e reconciliar logs; conteúdo de auditoria é dado pessoal |
| A10 Server-Side Request Forgery | Não foi identificado endpoint que busque URL arbitrária | Reavaliar se for adicionada integração de URL/importação |
