# Plano de resposta a incidentes

## Prioridades

1. Proteger usuários e conter o acesso comprometido.
2. Preservar evidências e registros; não apagar logs nem backups.
3. Comunicar as pessoas afetadas e cumprir prazos legais aplicáveis.
4. Recuperar o serviço, validar integridade e documentar as lições aprendidas.

Registre o incidente em um canal privado aprovado. Anote horários em UTC, responsáveis, decisões e IDs de correlação. Nunca copie tokens, senhas, chaves ou dados pessoais para tickets públicos.

## Checklist inicial

- [ ] Confirmar escopo, horário UTC de início e sistemas afetados.
- [ ] Nomear um responsável pela contenção e outro pela comunicação.
- [ ] Preservar logs do Cloud Logging, Vercel, GitHub e o arquivo imutável de auditoria.
- [ ] Capturar IDs de requisição/correlação, versões e configurações relevantes, sem copiar credenciais.
- [ ] Avaliar impacto em confidencialidade, integridade e disponibilidade e envolver o responsável por privacidade.
- [ ] Abrir um registro privado do incidente e iniciar uma linha do tempo.

## Chave, token ou segredo exposto

- [ ] Revogar a credencial no provedor de origem imediatamente; não basta apagar o arquivo ou reescrever o commit.
- [ ] Criar uma credencial substituta com menor privilégio, atualizar Secret Manager/GitHub/Vercel e validar o serviço.
- [ ] Revogar os tokens de atualização Firebase das contas potencialmente afetadas e desabilitar temporariamente contas suspeitas.
- [ ] Revisar logs desde a primeira exposição plausível, incluindo usos de IAM e operações administrativas.
- [ ] Remover a chave exposta de repositórios e artefatos onde for possível; tratar a cópia histórica como comprometida.
- [ ] Fazer nova varredura de segredos e registrar a rotação concluída sem incluir valores.

## Conta administrativa comprometida

- [ ] Usar outra conta administrativa verificada para bloquear a conta afetada no ItemHub.
- [ ] Se nenhuma conta segura estiver disponível, desabilitar o usuário no Firebase Authentication Console e revogar refresh tokens com Firebase Admin SDK em um ambiente administrativo confiável.
- [ ] Confirmar a revogação no backend (verificação de ID token com checagem de revogação) e remover sessões/dispositivos suspeitos.
- [ ] Revisar alterações de papel, aprovações, bloqueios, exportações, exclusões e acesso à auditoria.
- [ ] Rotacionar credenciais administrativas e revisar membros/credenciais de GitHub, Vercel, Google Cloud e domínio.
- [ ] Reabilitar somente após redefinir credenciais, validar MFA TOTP e revisar o dispositivo.

## Dados alterados ou removidos

- [ ] Bloquear temporariamente gravações ou credenciais de serviço comprometidas, preservando leitura para investigação quando seguro.
- [ ] Comparar auditoria Firestore com os objetos arquivados em Cloud Storage.
- [ ] Escolher um backup/PITR anterior ao evento e restaurá-lo em um banco de recuperação novo; nunca sobrescrever a produção durante a investigação.
- [ ] Validar contagens, índices, regras, integridade de itens, auditoria e fluxos críticos com um responsável do negócio.
- [ ] Aprovar separadamente o cutover e preservar o banco afetado para investigação conforme retenção.

## Comunicação e encerramento

- [ ] Avaliar com o responsável por privacidade se há incidente de dados pessoais e quais notificações legais são exigidas.
- [ ] Notificar usuários afetados com fatos confirmados, impacto, ações tomadas e medidas que devem adotar.
- [ ] Publicar aviso operacional quando a indisponibilidade afetar o uso, sem expor detalhes que facilitem abuso.
- [ ] Fazer revisão pós-incidente sem culpabilização: causa raiz, detecção, contenção, recuperação e ações com responsável/data.
- [ ] Confirmar rotação, validação do backup, alertas, revisão de permissões e encerramento formal.
