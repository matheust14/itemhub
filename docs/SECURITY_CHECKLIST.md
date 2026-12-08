# Checklist operacional de segurança

## Identidades e acesso (mensal)

- [ ] MFA resistente a phishing ou TOTP ativado para administradores de GitHub, Vercel, Google Cloud, DNS/domínio e e-mail.
- [ ] Revisar usuários Firebase, contas de serviço, papéis, contas bloqueadas e administradores sem uso.
- [ ] Confirmar que existe mais de um administrador de contingência e que cada um concluiu TOTP antes de exigir MFA.
- [ ] Revisar credenciais de deploy, Workload Identity Federation e privilégios IAM; remover chaves estáticas sem necessidade.
- [ ] Revisar mudanças recentes de papel, bloqueios e exportações na auditoria Firestore e no arquivo imutável.

## Repositório e entrega (por PR e mensal)

- [ ] Exigir PR para `main`, revisão de CODEOWNER, checks do CI e CodeQL antes de merge.
- [ ] Desabilitar force-push e exclusão de `main`; exigir commits assinados se o fluxo de assinatura estiver operacional.
- [ ] Verificar Gitleaks, `npm audit`, Dependency-Check Java, testes das Rules e Functions.
- [ ] Revisar alertas Dependabot e atualizar dependências vulneráveis com prioridade.
- [ ] Confirmar que secrets do CI estão no GitHub Secrets/ambiente protegido e não aparecem em logs.

## Firebase, Vercel e backend (mensal)

- [ ] Confirmar que CORS contém apenas origens Vercel e localhost de desenvolvimento aprovados.
- [ ] Revisar App Check em modo de observação; depois de validar tráfego legítimo, habilitar enforcement por serviço e no backend.
- [ ] Confirmar MFA TOTP: Identity Platform habilitado, todos os administradores inscritos e três controles alinhados: app Vercel, variável de backend e documento `system/security-config`.
- [ ] Revisar `firestore.rules`, `storage.rules` e testes com Emulator Suite antes de cada publicação.
- [ ] Confirmar `FIREBASE_APP_CHECK_MODE`, `FIREBASE_ADMIN_MFA_REQUIRED`, `FRONTEND_ORIGINS` e HTTPS no ambiente de produção.
- [ ] Revisar cabeçalhos CSP Report-Only e violações; promover CSP a bloqueio apenas após resolver violações legítimas.
- [ ] Confirmar source maps públicos desativados e que não há segredos em artefatos.

## Dados, continuidade e privacidade (trimestral)

- [ ] Confirmar PITR habilitado e backup diário do Firestore dentro da retenção aprovada.
- [ ] Confirmar exportação para projeto/região separados e executar restauração de teste em banco novo.
- [ ] Confirmar retenção do bucket de auditoria, permissão de escrita mínima e impossibilidade de apagar objetos durante a retenção.
- [ ] Revisar retenção de perfis, solicitações, auditoria, histórico da calculadora e logs de plataforma.
- [ ] Processar solicitações de titulares e registrar base, escopo, prazo e conclusão sem apagar registros sujeitos a obrigação de retenção.
- [ ] Verificar alertas de orçamento/cotas, falhas de archive, leituras/gravações anormais e erros 401/403/429.

## Trimestral

- [ ] Testar os roteiros em `SECURITY_OPERATIONS.md`.
- [ ] Rever este checklist, `INCIDENT_RESPONSE.md`, contatos e responsáveis de plantão.
- [ ] Revisar a matriz OWASP publicada em `SECURITY_OPERATIONS.md` e abrir tarefas para pendências.
