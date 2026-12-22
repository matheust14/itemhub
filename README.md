# ItemHub Web

Versão web do ItemHub: site estático (React + Vite + TypeScript) hospedado na **Vercel**,
com **Firebase Authentication e Firestore** e a API de segurança implementada como
**função serverless da Vercel** (`api/[...path].js` → `api/_lib/security-api.js`,
Node.js + firebase-admin) — a mesma superfície `/api/*` do backend Spring Boot
legado em `backend/` (mantido como referência/alternativa).
Leituras em tempo real continuam no Firestore; escritas sensíveis passam pela API. O
Storage de imagens de publicações não é mais usado pela aplicação;
objetos e regras já existentes são preservados para revisão manual.

## O que mudou em relação ao app original

| Área | Antes | Agora |
| --- | --- | --- |
| Dados (itens, movimentações, categorias, estantes, notificações, auditoria, histórico da calculadora) | Firestore + API REST (SQLite) | Leituras/listeners no Firestore; gravações sensíveis na API serverless; histórico da calculadora pessoal direto |
| Papel do usuário (VIEWER, USER, MODERATOR, ADMIN, SUPER_ADMIN) | `/auth/me` no backend | Perfil Firestore verificado a cada chamada pela API; custom claims sincronizadas |
| Login Google | plugin nativo Capacitor | Popup no navegador (redirect opcional no celular) |
| Plataforma | Android via Capacitor | Somente web (Capacitor removido) |
| Layout | CSS puro | **`useDevice()`** escolhe sidebar (PC) ou menu + barra inferior (celular) |
| Hospedagem | Firebase Hosting / Docker | Front-end + API **Vercel** (`vercel.json`, `api/`) |

## API de segurança (Vercel serverless)

A função serverless `api/[...path].js` → `api/_lib/security-api.js` é a implementação de
produção da API de segurança: valida ID tokens do Firebase com revogação, e-mail
verificado, estado atual do perfil e permissões do papel; grava auditoria no servidor;
e atende as mutações de itens, movimentações, taxonomia e administração — com a mesma
lógica do backend Java (`backend/`), incluindo transações Firestore, reautenticação
recente para ações sensíveis, rate limit e App Check. As Firebase Security Rules negam
essas escritas diretas, mantendo as leituras/listeners em tempo real. Não exige conta
de faturamento no Google Cloud.

### Configuração

Nas *Environment Variables* da Vercel (sem prefixo `VITE_`):

- **`FIREBASE_SERVICE_ACCOUNT_JSON`** (obrigatória em produção): conteúdo completo do
  JSON da chave da service account — Firebase Console → Configurações do projeto →
  Contas de serviço → *Gerar nova chave privada*. É segredo de servidor; nunca use
  `VITE_` nem commite a chave.
- **`FIREBASE_PROJECT_ID`**: já usada pela análise Gemini; o `project_id` do JSON também
  basta, mas manter a variável é recomendado.
- Opcionais: `FRONTEND_ORIGINS` (CORS apenas para acessos diretos — em produção o front
  chama `/api/*` same-origin e não precisa), `ADMIN_MFA_REQUIRED` (exige TOTP para
  ADMIN/SUPER_ADMIN), `APP_CHECK_MODE` (`off`/`monitor`/`enforce`, padrão `monitor`).

Basta fazer um novo deployment — nenhuma outra configuração é necessária. Em
desenvolvimento local, `vercel dev` usa Application Default Credentials
(`gcloud auth application-default login`) quando `FIREBASE_SERVICE_ACCOUNT_JSON` não
está definida; para dev sem backend, `VITE_API_BASE_URL` continua apontando para o
Spring Boot local (`cd backend && mvn spring-boot:run`).

A function `archiveAuditLog` em `functions/` (gatilho Firestore → bucket travado) é
independente e opcional: sem `AUDIT_ARCHIVE_BUCKET` ela apenas falha — a API na Vercel
não depende dela.

### Backend Java (alternativa)

O serviço `backend/` (Spring Boot) permanece no repositório como implementação de
referência e alternativa de deploy (Cloud Run). Para usá-lo em vez da API embutida,
defina `API_BACKEND=java` e `JAVA_API_BASE_URL=<origem-do-Cloud-Run>` nas variáveis da
Vercel — `api/[...path].js` passa a fazer proxy para ele. Siga
[backend/README.md](./backend/README.md) para o deploy no Cloud Run.

### Análise Gemini sem Cloud Run

A análise de IA não depende do backend Java nem de uma implantação no Cloud Run. A função
server-side `api/ai/stock-analysis.js`, publicada junto com o frontend pela Vercel, valida o
ID token do Firebase, confirma o estado atual do perfil no Firestore e encaminha somente
métricas agregadas ao Gemini. As leituras são feitas pelo usuário autenticado e continuam
sujeitas às Firebase Security Rules.

Na Vercel, configure `GEMINI_API_KEY` como variável secreta e `FIREBASE_PROJECT_ID` com o ID
público do projeto Firebase; não use `VITE_` para a chave Gemini. O modelo é opcional. Depois
faça um novo deployment. Esse fluxo elimina qualquer backend separado para a análise, mas não
substitui a API de segurança (`api/_lib/security-api.js`) necessária às gravações sensíveis
(itens, movimentações e administração). A
disponibilidade de cotas gratuitas do Gemini depende da conta, região e modelo; não ative
nenhum plano pago se não quiser incorrer em cobranças.

## Detecção de PC × mobile

`src/device/DeviceContext.tsx` expõe:

```tsx
const { type, isMobile, isTablet, isDesktop, isCompact, isTouch, isPortrait, isStandalone, os } = useDevice();

<DeviceSwitch mobile={<ListaEmCartoes />} desktop={<TabelaCompleta />} />
```

- **Regra principal: largura da janela** (mobile ≤ 767 px, tablet ≤ 1023 px, desktop acima). Assim um
  navegador de PC com janela estreita recebe o layout mobile.
- User agent / Client Hints e `pointer: coarse` só desempatam casos de borda (celular em paisagem,
  iPad que se identifica como Mac).
- Reage a `resize`, `orientationchange` e mudança de ponteiro; grava `data-device` e `data-touch` no
  `<html>` para uso em CSS (`[data-device="mobile"] { ... }`).
- Onde já é usado: `DashboardLayout` (sidebar × drawer + barra inferior), exportação de PDF
  (Web Share no celular, download no PC) e login Google.

## Carregamento, tempo real e desempenho

- As páginas de itens, movimentações, auditoria e usuários assinam apenas a tela atual com
  `onSnapshot`; continuam em tempo real e usam paginação por cursor. Itens e movimentações pedem
  até 12/50 registros por página (mais um documento para detectar a próxima página), auditoria 50
  e usuários 20.
- O Dashboard usa agregações de contagem/soma, além dos últimos 8 itens e 4 movimentações. As
  agregações retornam contagens, não os documentos; o custo faturável depende dos índices e do
  volume consultado no Firebase.
- Categorias e estantes são referências compartilhadas e usam uma assinatura de contexto. O
  histórico da calculadora assina somente os 50 registros mais recentes do usuário.
- Exportações completas percorrem todas as páginas correspondentes apenas quando o usuário pede
  CSV/PDF ou backup. Relatórios paginam 50 registros; a pesquisa por título usa prefixo no servidor.
- O Firestore ativa cache local persistente com suporte a várias abas e recua para o cache padrão
  quando o navegador não consegue inicializá-lo. Rotas são carregadas sob demanda; Firebase,
  gráficos e PDF ficam em chunks separados. A busca global pode ser aberta pelo botão de busca ou
  com `Ctrl+K` / `Cmd+K`.

### Medição desta build e leituras

| Medida | Antes | Depois |
| --- | ---: | ---: |
| Bytes dos assets em `dist/assets/` | 2.653.760 bytes | 2.670.764 bytes |
| Variação | — | +17.004 bytes (+0,64%) |
| Consultas de itens/movimentações por atualização | `refreshAll` lia coleções operacionais completas (dependia do tamanho dos dados) | assinaturas limitadas e páginas por cursor |

O tamanho é a soma dos arquivos em `dist/assets/` após `npm run build` (sem `index.html`); os bytes
comprimidos variaram por arquivo e podem ser conferidos no relatório do Vite. Os números de leituras abaixo
descrevem o limite de documentos nas consultas iniciais atuais, não uma medição de cobrança: o
projeto não tem telemetria de leituras ligada ao Firebase de produção. Cache pode reduzir leituras
de rede e cada atualização de documento em um listener pode gerar leitura adicional.

| Tela | Documentos observados/carregados por consulta inicial |
| --- | ---: |
| Dashboard | 8 itens + 4 movimentações; quatro consultas agregadas |
| Publicações | até 13 itens por página |
| Detalhes | 1 item + até 50 movimentações |
| Movimentações | até 51 por página |
| Auditoria | até 51 por página + consultas agregadas para os contadores |
| Usuários | até 21 por página |
| Calculadora | até 50 registros do próprio usuário |
| Categorias/estantes e notificações | até 100 notificações; categorias e estantes seguem o tamanho dessas coleções de referência |
| Relatórios/exportação | até 51 por página; exportar percorre todos os resultados filtrados sob demanda |

Para comparar leituras faturadas antes/depois com precisão, registre a telemetria de uso do
Firestore no projeto, teste as mesmas telas e filtros com a mesma base e separe leituras de
documentos das consultas agregadas e das atualizações em tempo real.

## 1. Configurar o Firebase

1. No [Console do Firebase](https://console.firebase.google.com), use o projeto atual.
2. **Authentication → Sign-in method**: ative *E-mail/senha* e *Google*.
3. **Authentication → Settings → Authorized domains**: adicione o domínio da Vercel
   (`seu-projeto.vercel.app`) e seu domínio próprio, se houver.
4. **Firestore**: crie se ainda não existir. Não é necessário criar um bucket do Firebase Storage
   para o fluxo atual; se já houver objetos ou regras de Storage de imagens de publicações, preserve-os
   até revisar a retenção e removê-los manualmente.
5. Antes de publicar regras que exigem `approved: true`, execute o backfill descrito em
   [Migração de dados existentes](#migração-de-dados-existentes); isso evita bloquear contas atuais.
6. Publique regras e índices (precisa do [Firebase CLI](https://firebase.google.com/docs/cli)):
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
   Não altere regras de Storage existentes durante esta mudança; publique-as separadamente apenas
   se a configuração legada do projeto exigir isso.
7. **App Check**: registre o app web com reCAPTCHA v3 e cadastre a chave em
   `VITE_FIREBASE_APPCHECK_SITE_KEY`. Comece em monitoramento; só habilite enforcement em cada
   serviço após validar o tráfego legítimo. Siga a migração gradual em
   [docs/SECURITY_OPERATIONS.md](./docs/SECURITY_OPERATIONS.md).

## 2. Papéis, autoria e primeiro administrador

Os registros de itens, movimentações, categorias e estantes são compartilhados entre todas as
contas verificadas. O histórico da calculadora continua privado por usuário. A autoria das
publicações e alterações é registrada com UID e nome; a tela de auditoria detalha as ações
administrativas.

| Papel | Itens | Movimentações | Categorias/estantes | Usuários/auditoria |
| --- | --- | --- | --- | --- |
| `VIEWER` | Lê | Lê | Lê | Sem acesso administrativo |
| `USER` | Cria/edita | Registra; não edita/exclui histórico | Lê | Sem acesso administrativo |
| `MODERATOR` | Cria/edita/exclui | Registra; não edita/exclui histórico | Gerencia | Sem acesso administrativo |
| `ADMIN` | Tudo de MODERATOR | Registra; pode limpar histórico no reset | Tudo de MODERATOR | Administra usuários abaixo de ADMIN e lê auditoria |
| `SUPER_ADMIN` | Tudo de ADMIN | Tudo de ADMIN | Tudo de ADMIN | Gerencia administradores e pode remover acesso; auditoria é append-only |

Somente `SUPER_ADMIN` pode promover/rebaixar `ADMIN`/`SUPER_ADMIN`; não pode alterar o próprio
papel, bloquear/remover a si mesmo ou desativar o último `SUPER_ADMIN`.

As alterações de papel e estado de acesso são feitas pelas APIs administrativas, que validam os
custom claims e o perfil atual no Firestore. As regras consultam o perfil em cada operação: reduzir
um papel, bloquear ou remover um usuário invalida imediatamente os privilégios antigos do token.
O app também acompanha o documento do próprio usuário em tempo real. As APIs impedem alterar a
própria conta e preservam ao menos um `ADMIN` ativo; somente `SUPER_ADMIN` gerencia outros
administradores. Alterações feitas diretamente pelo Firebase Admin SDK ou pelo Console ainda
precisam seguir essas salvaguardas de negócio.

### Aprovação de novos acessos

Novas contas de e-mail/senha só solicitam acesso depois da confirmação do endereço; quem entra antes
da confirmação é encaminhado a `/verify-email`. O primeiro acesso via Google cria a solicitação
diretamente. Até uma decisão administrativa, a pessoa fica em `/pending` e não recebe acesso a itens,
taxonomias, movimentações, notificações, auditoria ou
Storage. A autorização exige o custom claim `approved: true` e um perfil ativo aprovado em
`users/{uid}`; um perfil ausente, bloqueado ou removido não concede acesso, mesmo com claims antigos.
O perfil próprio e a própria solicitação continuam legíveis para que a pessoa veja seu estado,
motivo de rejeição e data do pedido. As regras de Storage também consultam o perfil no Firestore;
habilite a integração Storage→Firestore no projeto antes de publicar essas regras.

`users/{uid}` espelha `status` (`PENDING`, `APPROVED`, `REJECTED`, `BLOCKED` ou `REMOVED`), `role`,
`requestedAt`, `decidedAt`, `decidedBy`, `decidedByName`, `rejectionReason`, `provider` e
`ultimoAcessoEm`. `accessRequests/{uid}` mantém uma solicitação por UID, número de tentativas e
metadados da decisão. Um pedido rejeitado pode ser reenviado após 24 horas, até três tentativas.
Somente o servidor altera a decisão; `ADMIN` pode aprovar até `MODERATOR`, e apenas
`SUPER_ADMIN` pode conceder `ADMIN` ou `SUPER_ADMIN`. A auditoria é append-only e não pode ser
apagada pela interface.

Os endpoints da API `/api/request-access`, `/api/approve-access` e `/api/reject-access`
validam o ID token com Firebase Admin. Decisões atualizam a solicitação, o perfil e a auditoria
em transação e aplicam `approved`/`role` aos custom claims. A tela
`/admin/approvals` recebe pedidos pendentes em tempo real; notificações administrativas usam
`audience: "ADMIN"` e não são consultáveis por outros papéis. Novas solicitações criam uma
notificação interna no Firestore; nenhuma informação pessoal é enviada a um provedor de e-mail
externo.

Crie uma conta no site e confirme o e-mail. Para conceder o primeiro papel `SUPER_ADMIN` (ou
`ADMIN`), use uma credencial Firebase Admin privada e o e-mail da conta:

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\caminho\seguro\serviceAccount.json"
$env:ADMIN_EMAIL = "voce@exemplo.com"
$env:ADMIN_ROLE = "SUPER_ADMIN"
npm run admin:promote
```

```bash
npm run seed:taxonomy
```

Nunca salve nem commite a chave JSON. Saia e entre novamente no site para receber o custom claim.
`ADMIN_ROLE` aceita `VIEWER`, `USER`, `MODERATOR`, `ADMIN` ou `SUPER_ADMIN`.

Depois de ativar as permissões e publicar as regras, preencha autoria histórica sem sobrescrever
campos existentes:

```powershell
npm run data:backfill-authors
```

O comando usa a mesma credencial Firebase Admin e pode levar alguns minutos em bancos grandes.

> Itens que já estão no Firestore continuam funcionando. Para trazer itens do SQLite antigo, use o
> script `migrate-items-to-firestore` do projeto original. Categorias/estantes antigas do SQLite não
> migram sozinhas: use `seed:taxonomy` ou a importação de backup em *Configurações*.

## 3. Rodar localmente

```bash
cp .env.example .env.local   # preencha com os valores do app web (Configurações do projeto)
npm install                   # Node.js 24.x LTS
npm run dev                  # http://localhost:3000
```

Antes de abrir um pull request, execute `npm run typecheck`, `npm run lint`,
`npm run format:check`, `npm test` e `npm run build`. A CI também executa os testes
específicos de IA e análise de estoque.

## 4. Publicar na Vercel

1. Suba esta pasta para um repositório (o `.gitignore` já ignora `.env*` e chaves).
2. Na Vercel: **Add New → Project →** importe o repositório. O `vercel.json` já define framework
   Vite, build `npm run build`, saída `dist`, fallback de rotas do React Router, cabeçalhos de
   segurança (CSP, HSTS...) e cache de `/assets`.
   O projeto usa Node.js 24.x LTS, compatível com o runtime atual da Vercel.
3. **Settings → Environment Variables**: cadastre as variáveis web do `.env.example`
   (`VITE_FIREBASE_*`, `VITE_API_BASE_URL` e, se usar, `VITE_FIREBASE_APPCHECK_SITE_KEY`) para
   *Production* e *Preview*. Para a API de segurança server-side, cadastre
   `FIREBASE_SERVICE_ACCOUNT_JSON` (JSON da chave da service account — ver seção
   "API de segurança") e, opcionalmente, `FRONTEND_ORIGINS`, `ADMIN_MFA_REQUIRED` e
   `APP_CHECK_MODE`. `VITE_API_BASE_URL` só é necessária em desenvolvimento local.
   `API_BACKEND=java` + `JAVA_API_BASE_URL` só se você voltar a usar o backend Spring
   Boot no Cloud Run (proxy legado em `api/_lib/javaProxy.js`).
   Para habilitar somente a análise Gemini, também cadastre `GEMINI_API_KEY` e
   `FIREBASE_PROJECT_ID` para o ambiente desejado; a chave Gemini deve permanecer sem o prefixo
   `VITE_`.
4. Faça o deploy. Domínios de *preview* (`*-git-*.vercel.app`) também precisam estar em
   *Authorized domains* para o login funcionar neles.

As variáveis `VITE_*` vão para o navegador por definição: a segurança dos dados vem das **regras do
Firestore/Storage**, não do segredo dessas chaves.

## Login no celular (opcional)

Por padrão o Google abre em popup, que funciona na maioria dos navegadores móveis. Se algum
navegador bloquear, use o redirecionamento: defina `VITE_AUTH_USE_REDIRECT_ON_MOBILE=true`.
Em navegadores que bloqueiam armazenamento de terceiros, o redirect só funciona se o domínio de
autenticação for o mesmo do site. Para isso:

1. Em `vercel.json`, adicione **antes** do rewrite `/(.*)`:
   ```json
   { "source": "/__/auth/:path*", "destination": "https://SEU-PROJECT-ID.firebaseapp.com/__/auth/:path*" }
   ```
2. Defina `VITE_FIREBASE_AUTH_DOMAIN=seu-projeto.vercel.app` (ou seu domínio próprio).
3. No Google Cloud Console → Credenciais → cliente OAuth web, adicione
   `https://seu-projeto.vercel.app/__/auth/handler` em *URIs de redirecionamento autorizados*.

## Estrutura dos dados no Firestore

| Caminho | Conteúdo e acesso |
| --- | --- |
| `items/{id}` | Publicações compartilhadas; nome/código/categoria/estante, quantidade, autoria e timestamps |
| `categories/{id}`, `locations/{id}` | Taxonomia compartilhada e autoria; alterações via API por MODERATOR+ |
| `stockMovements/{id}` | Histórico compartilhado, autor, tipo, motivo e quantidades antes/depois |
| `notifications/{id}` | Notificações compartilhadas (`audience: ALL`) ou restritas a admins (`audience: ADMIN`) |
| `users/{uid}` | Perfil, e-mail, nome, foto, papel espelhado para exibição, estado de aprovação/bloqueio, datas de solicitação/decisão e acesso recente |
| `accessRequests/{uid}` | Solicitação por UID, provedor, estado, tentativas e decisão administrativa |
| `users/{uid}/calculatorHistory/{id}` | Histórico privado da calculadora |
| `auditLogs/{id}` | Eventos append-only; leitura somente para ADMIN+ e gravação exclusiva pelo servidor |

O papel atual de `users/{uid}.role` é a fonte de autorização nas regras do Firestore e Storage; os
custom claims continuam exigindo conta aprovada e não bloqueada. Logs padronizados incluem
`userId`, `userName`, `userRole`, `action`,
`entity`, `entityId`, `details`, `criadoEm` e, quando aplicável, `changes` com valores anterior e
novo limitados e sem descrição integral ou outros dados sensíveis. Os filtros de ação, entidade,
usuário e período são aplicados no Firestore quando compatíveis; a busca textual restante é local.
Índices compostos estão em `firestore.indexes.json`. Criação/edição/exclusão operacional e
movimentações gravam o documento e o evento de auditoria na mesma transação. Eventos de login,
solicitação/aprovação de acesso, bloqueio, alteração de papel, exportação e reset são gravados pela
API; as regras negam qualquer criação/alteração/exclusão de auditoria pelo cliente.

### Migração de dados existentes

1. Faça backup do Firestore e confirme o projeto Firebase selecionado.
2. Configure a identidade de serviço da API: gere a chave JSON da service account no
   Firebase Console e cadastre como `FIREBASE_SERVICE_ACCOUNT_JSON` nas variáveis da
   Vercel (segredo de servidor — nunca no navegador, no Git ou com prefixo `VITE_`).
   Localmente, use ADC (`gcloud auth application-default login`) ou o mesmo JSON em um
   `.env.local`/`.env` fora do commit.
3. Simule o backfill de acesso e revise a lista:
   ```bash
   npm run data:backfill-approved -- --dry-run
   ```
4. Antes de publicar as regras que exigem aprovação, aplique o backfill:
   ```bash
   npm run data:backfill-approved
   ```
   O script percorre usuários do Firebase Authentication, preserva os custom claims existentes,
   define `approved: true` e cria/atualiza o perfil como `APPROVED`. Também marca notificações
   legadas sem audiência como `ALL`, para continuarem visíveis sob as novas regras. O modo
   `--dry-run` não grava.
5. Promova o primeiro `SUPER_ADMIN` com `npm run admin:promote` antes de liberar cadastros novos.
   Esse comando também marca a conta como aprovada e permite a entrada sem solicitação.
6. Cadastre `FIREBASE_SERVICE_ACCOUNT_JSON` nas variáveis da Vercel e faça um novo
   deployment — a API embutida em `api/[...path].js` passa a responder `/api/*`
   (o proxy `api/_lib/javaProxy.js` só é usado com `API_BACKEND=java`). Se optar pelo
   backend Java no Cloud Run, o passo equivalente está em `backend/README.md`.
   Depois publique
   regras, índices e Storage:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
   A API roda fora da Vercel; o front-end chama a origem configurada e não usa credenciais
   administrativas. Se o Storage ainda não tiver bucket inicializado, crie-o no Console do Firebase e
   repita `firebase deploy --only storage`.
7. Teste uma conta antiga e uma conta nova antes de anunciar a migração. O perfil é consultado
   pelo backend a cada chamada; mudanças de papel e bloqueios têm efeito imediato na API.
8. Execute `npm run data:backfill-authors`. O script preenche apenas campos ausentes em
   `items`, `categories` e `locations`, usando `users` e `auditLogs` quando há dados compatíveis;
   autoria que não existir na fonte será marcada como `Usuário desconhecido`.
9. Valide categorias/estantes e amostras de autoria, então monitore login e operações. O backfill
   pode ser repetido, mas deve ser executado por operador com credenciais Admin.

#### Teste manual do fluxo de aprovação

1. Cadastre uma conta de e-mail/senha, confirme o e-mail e entre; confirme que só `/pending` aparece.
2. Entre como ADMIN/SUPER_ADMIN em outra sessão: confira badge, toast ao chegar um pedido novo e a
   notificação administrativa no sino; aprove com o papel inicial `USER`.
3. Confirme que a primeira sessão atualiza o token e entra automaticamente, sem logout/login.
4. Repita com uma solicitação rejeitada com motivo e confira a tela de acesso negado e a opção de
   solicitar novamente após 24 horas (até três tentativas).
5. Faça duas decisões simultâneas em sessões administrativas; uma deve concluir e a outra mostrar
   “Já decidido por [nome]”.
6. Bloqueie uma conta aprovada e confira que a sessão perde acesso às telas/dados do negócio e
   passa para a tela de bloqueio.

## Reforço de segurança

- CI em PR e push na `main`: lint, build, testes de aplicação e Firebase Rules, npm audit,
  Maven/Dependency-Check, testes da função de auditoria, CodeQL e Gitleaks. Configure `NVD_API_KEY`
  como GitHub Secret para Dependency-Check.
- Gitleaks local: `python -m pip install pre-commit` e `pre-commit install`.
- MFA TOTP e reautenticação recente estão implementados, mas MFA inicia desativado para permitir
  cadastro seguro de todos os administradores antes do enforcement. Siga os passos de
  [docs/SECURITY_OPERATIONS.md](./docs/SECURITY_OPERATIONS.md) antes de definir
  `VITE_ADMIN_MFA_REQUIRED` ou `FIREBASE_ADMIN_MFA_REQUIRED`.
- App Check na API inicia em `APP_CHECK_MODE=monitor` (variável da Vercel); não mude
  para `enforce` até registrar os apps e validar tráfego legítimo. Firebase
  Auth/Firestore/Storage têm configuração separada no Console.
- A CSP está em Report-Only com coleta sanitizada em `/api/csp-report`; não a promova a bloqueio
  antes de revisar as violações legítimas.
- A função `archiveAuditLog` grava eventos em bucket separado; bucket, IAM de escrita, retenção e
  lock exigem configuração manual. O lock de retenção é irreversível.
- Backups, restauração, resposta a incidentes e checklist operacional estão em
  [docs/SECURITY_OPERATIONS.md](./docs/SECURITY_OPERATIONS.md),
  [docs/INCIDENT_RESPONSE.md](./docs/INCIDENT_RESPONSE.md) e
  [docs/SECURITY_CHECKLIST.md](./docs/SECURITY_CHECKLIST.md).

## Observações

- "Configurações → Redefinir sistema" apaga dados compartilhados direto no Firestore e exige
  administrador. A ação pede confirmação textual e preserva os registros de auditoria.
- As regras permitem que administradores apaguem `stockMovements` para suportar redefinição; remova
  `allow delete: if isAdmin()` dessa coleção se o histórico precisar ser imutável.
- Execute `npm run test:security:rules` para testar regras de itens, taxonomias, movimentações,
  perfis, auditoria, MFA e Storage com os emuladores Firebase. Requer JDK 25 ou superior.
