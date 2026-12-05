# ItemHub Web

Versão web do ItemHub: site estático (React + Vite + TypeScript) que conversa direto com o
**Firebase** (Authentication, Firestore e Storage) e é hospedado na **Vercel**. Não existe mais
backend próprio (o Express + SQLite da versão antiga não roda na Vercel).

## O que mudou em relação ao app original

| Área | Antes | Agora |
| --- | --- | --- |
| Dados (itens, movimentações, categorias, estantes, notificações, auditoria, histórico da calculadora) | Firestore + API REST (SQLite) | **Tudo no Firestore** (`src/services/api.ts`) |
| Papel do usuário (USER, MODERATOR, ADMIN, SUPER_ADMIN) | `/auth/me` no backend | **Custom claims** do Firebase (`npm run admin:promote`) |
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
5. Publique as regras e índices (precisa do [Firebase CLI](https://firebase.google.com/docs/cli)):
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
6. *(Recomendado)* **App Check**: registre o app web com reCAPTCHA v3, copie a chave de site para
   `VITE_FIREBASE_APPCHECK_SITE_KEY` e só depois ative a aplicação (enforcement) no console.

## 2. Primeiro acesso: administrador e dados iniciais

Crie uma conta no site e confirme o e-mail. Depois, com uma chave de service account
(Console → Configurações do projeto → Contas de serviço → Gerar nova chave privada; **nunca** commite
esse arquivo):

```bash
npm install
export GOOGLE_APPLICATION_CREDENTIALS=./serviceAccount.json

ADMIN_EMAIL=voce@exemplo.com ADMIN_ROLE=ADMIN npm run admin:promote   # papel de administrador
npm run seed:taxonomy                                                  # categorias e estantes iniciais
```

Saia e entre de novo no site para o novo papel valer. `ADMIN_ROLE=MODERATOR` dá permissão para
editar categorias e estantes sem ser administrador.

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

`items`, `stockMovements`, `categories`, `locations`, `notifications`, `auditLogs` e
`users/{uid}/calculatorHistory`. Permissões em `firestore.rules`:
leitura para contas autenticadas, verificadas e não bloqueadas; escrita em categorias/estantes só para MODERATOR+; logs de auditoria só
para administradores; histórico da calculadora só do próprio usuário.

## Observações

- "Configurações → Redefinir sistema" agora apaga os dados direto no Firestore e exige administrador.
  As regras permitem que administradores apaguem `stockMovements` (antes era imutável) por causa
  dessa função; remova o `delete: if isAdmin()` dessa coleção se preferir manter o histórico intocável.
- Os testes de regras (`npm run test:security:rules`) cobrem `items`, `stockMovements` e Storage;
  as coleções novas ainda não têm testes.


## Compartilhamento e autoria dos dados

- Itens, categorias, estantes, movimentações de estoque e notificações são compartilhados entre as contas do mesmo projeto Firebase. Qualquer conta autenticada, com e-mail verificado e não bloqueada pode lê-los; eles não são públicos anonimamente, mas não são separados por usuário.
- Imagens de itens também podem ser lidas por essas contas. O envio e a exclusão ficam restritos à conta proprietária da pasta no Storage.
  - As regras limitam as alterações: itens podem ser editados pelo criador ou por administrador; categorias e estantes, por MODERATOR, ADMIN ou SUPER_ADMIN; movimentações de estoque, pelo criador do item ou por administrador.
    - O histórico da calculadora (`users/{uid}/calculatorHistory`) é privado por conta.
      - O app tenta registrar criação, edição e exclusão de itens/categorias/estantes e movimentações de estoque em `auditLogs`. O registro contém UID da conta, nome de perfil (ou e-mail), data, ação, entidade e detalhes. Administradores consultam esses registros em `/admin/logs`; o nome de perfil não comprova a identidade civil da pessoa.
        - A gravação da auditoria é assíncrona: se ela falhar, a alteração principal ainda pode ser concluída. Alterações antigas só podem ser atribuídas se houver um registro correspondente.
