# ItemHub Web

Versão web do ItemHub: site estático (React + Vite + TypeScript) que conversa direto com o
**Firebase** (Authentication, Firestore e Storage) e é hospedado na **Vercel**. Não existe mais
backend próprio (o Express + SQLite da versão antiga não roda na Vercel).

## O que mudou em relação ao app original

| Área | Antes | Agora |
| --- | --- | --- |
| Dados (itens, movimentações, categorias, estantes, notificações, auditoria, histórico da calculadora) | Firestore + API REST (SQLite) | **Tudo no Firestore** (`src/services/api.ts`) |
| Papel do usuário (VIEWER, USER, MODERATOR, ADMIN, SUPER_ADMIN) | `/auth/me` no backend | **Custom claims** do Firebase (`npm run admin:promote`) |
| Login Google | plugin nativo Capacitor | Popup no navegador (redirect opcional no celular) |
| Plataforma | Android via Capacitor | Somente web (Capacitor removido) |
| Layout | CSS puro | **`useDevice()`** escolhe sidebar (PC) ou menu + barra inferior (celular) |
| Hospedagem | Firebase Hosting / Docker | **Vercel** (`vercel.json`) |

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

## 1. Configurar o Firebase

1. No [Console do Firebase](https://console.firebase.google.com), use o projeto atual.
2. **Authentication → Sign-in method**: ative *E-mail/senha* e *Google*.
3. **Authentication → Settings → Authorized domains**: adicione o domínio da Vercel
   (`seu-projeto.vercel.app`) e seu domínio próprio, se houver.
4. **Firestore** e **Storage**: crie se ainda não existirem.
5. Publique regras, índices e Storage (precisa do [Firebase CLI](https://firebase.google.com/docs/cli)):
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
6. *(Recomendado)* **App Check**: registre o app web com reCAPTCHA v3, copie a chave de site para
   `VITE_FIREBASE_APPCHECK_SITE_KEY` e só depois ative a aplicação (enforcement) no console.

## 2. Papéis, autoria e primeiro administrador

Os registros de itens, movimentações, categorias e estantes são compartilhados entre todas as
contas verificadas. O histórico da calculadora continua privado por usuário. A autoria das
publicações e alterações é registrada com UID e nome; a tela de auditoria detalha as ações
administrativas.

| Papel | Permissões |
| --- | --- |
| `VIEWER` | Consulta os dados compartilhados |
| `USER` | Cria e edita itens, registra movimentações |
| `MODERATOR` | Também exclui itens e gerencia categorias/estantes |
| `ADMIN` | Também administra usuários, consulta auditoria e redefine dados |
| `SUPER_ADMIN` | Pode conceder/rebaixar papéis de administrador e remover contas; não pode ser bloqueado ou removido pelas APIs |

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
npm install
npm run dev                  # http://localhost:3000
```

## 4. Publicar na Vercel

1. Suba esta pasta para um repositório (o `.gitignore` já ignora `.env*` e chaves).
2. Na Vercel: **Add New → Project →** importe o repositório. O `vercel.json` já define framework
   Vite, build `npm run build`, saída `dist`, fallback de rotas do React Router, cabeçalhos de
   segurança (CSP, HSTS...) e cache de `/assets`.
3. **Settings → Environment Variables**: cadastre as variáveis do `.env.example`
   (`VITE_FIREBASE_*` e, se usar, `VITE_FIREBASE_APPCHECK_SITE_KEY`) para *Production* e *Preview*.
   Para habilitar `/api/set-role`, `/api/set-blocked` e `/api/remove-user`, cadastre também
   `FIREBASE_SERVICE_ACCOUNT_JSON` como variável privada de ambiente da Vercel: cole o JSON
   completo da service account, sem prefixo `VITE_`. Restrinja o acesso a essa credencial.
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

`items`, `stockMovements`, `categories`, `locations`, `notifications`, `auditLogs`,
`users/{uid}` e `users/{uid}/calculatorHistory`. As regras em `firestore.rules` são a fonte de
autorização: itens e movimentações são compartilhados; categorias/estantes só podem ser alteradas
por `MODERATOR+`; auditoria e administração de usuários são restritas; histórico da calculadora só
é acessível pelo próprio usuário.

## Observações

- "Configurações → Redefinir sistema" apaga dados compartilhados direto no Firestore e exige
  administrador. A ação pede confirmação textual e preserva os registros de auditoria.
- As regras permitem que administradores apaguem `stockMovements` para suportar redefinição; remova
  `allow delete: if isAdmin()` dessa coleção se o histórico precisar ser imutável.
- Execute `npm run test:security:rules` para testar regras de itens, taxonomias, movimentações,
  perfis, auditoria e Storage com os emuladores Firebase. Requer Java instalado.
