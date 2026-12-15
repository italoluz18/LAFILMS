# Especificação de Segurança Firestore — LA FILMS

## 1. Invariantes de Dados e Controle de Acesso
1. Os administradores criadores do sistema (`italo.luz18@hotmail.com` e `italo.holanda28@hotmail.com`, com `email_verified == true`) possuem acesso administrativo para gerenciar `/authorizedEmails/{emailId}` e visualizar (`get` / `list`) qualquer estúdio `/studios/{studioId}` e suas subcoleções.
2. Apenas e-mails explicitamente presentes em `/authorizedEmails/{email}` com `active == true` (ou o próprio administrador) podem criar, ler ou gravar dados em seu estúdio individual `/studios/{request.auth.uid}`.
3. Cada usuário autorizado opera exclusivamente o seu próprio estúdio (`studioId == request.auth.uid`), nunca podendo ler ou alterar dados de outro usuário.
4. Usuários comuns só podem consultar (`get`) o próprio documento em `/authorizedEmails/{seuEmail}`, sendo proibidos de listar outros e-mails autorizados (`allow list: if isAdmin()`).
5. Todo pagamento (`payments/{paymentId}`) deve referenciar um agendamento existente, e todo agendamento (`bookings/{bookingId}`) deve referenciar um cliente existente.
6. `createdAt` é imutável e deve ser `request.time` na criação; `updatedAt` deve ser `request.time` em toda criação e atualização.

## 2. Payloads Adversariais ("Dirty Dozen")
1. **Unauthorized Email Access**: Usuário autenticado cujo e-mail não consta em `/authorizedEmails` tentando criar `/studios/{uid}` -> `PERMISSION_DENIED`.
2. **Paused / Revoked Email Access**: Usuário com `active: false` em `/authorizedEmails/{email}` tentando criar agendamento -> `PERMISSION_DENIED`.
3. **Self-Authorization Escalation**: Usuário não-admin tentando criar ou atualizar `/authorizedEmails/{seuEmail}` -> `PERMISSION_DENIED`.
4. **Email List Scraping**: Usuário não-admin tentando listar `/authorizedEmails` -> `PERMISSION_DENIED`.
5. **Email Spoofing**: Usuário com `email_verified: false` tentando se passar pelo admin -> `PERMISSION_DENIED`.
6. **Cross-Tenant Read/Write**: Usuário autorizado A tentando ler ou alterar `/studios/{uidB}/bookings` -> `PERMISSION_DENIED`.
7. **Admin Privilege Spoof on Studio List**: Usuário comum tentando listar `/studios` -> `PERMISSION_DENIED`.
8. **Shadow Field Injection**: Payload com campo extra `isAdmin: true` em `/studios/{uid}/packages` -> `PERMISSION_DENIED`.
9. **ID Poisoning**: ID de documento fora do padrão ou maior que 128 chars -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Payload enviando `createdAt` manual -> `PERMISSION_DENIED`.
11. **Negative Payment Amount**: Pagamento com `amount <= 0` -> `PERMISSION_DENIED`.
12. **Orphan Payment**: Pagamento sem `bookingId` existente no mesmo estúdio -> `PERMISSION_DENIED`.
