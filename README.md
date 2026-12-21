# Banho Livre v2

Painel compartilhado para quatro chuveiros, com fila anônima, três avatares, timers e avisos.

## Disposição visual dos quartos

A grade representa a casa: na coluna esquerda, suíte 3 em cima da suíte 1; na coluna direita, suíte 4 em cima da suíte 2. Em telas muito estreitas, a ordem vertical é 3, 1, 4, 2.

## O que mudou
- Temporizador de duração do banho e indicação de última atualização.
- Confirmação antes de liberar um banheiro.
- Indicador de conexão e reconexão do Realtime.
- Fila única compartilhada entre os celulares, sem nomes ou cadastro.
- Cada navegador recebe um identificador aleatório local e escolhe um dos três bonequinhos coloridos.
- Ao clicar em **Começar banho**, o celular é retirado automaticamente da fila.
- Quando a pessoa fica em primeiro e existe suíte livre, o site mostra um aviso, tenta vibrar/tocar um sinal e envia notificação do navegador se a permissão estiver concedida.

## Atualizar o site existente
1. Baixe/extraia esta pasta e envie os arquivos para o mesmo repositório GitHub, substituindo `index.html`, `app.js` e `style.css`; mantenha `config.js` com os dados do seu projeto Supabase.
2. Envie também o arquivo `supabase-v2.sql`.
3. No Supabase, abra **SQL Editor → New query**, cole todo o conteúdo de `supabase-v2.sql` e clique **Run** uma única vez.
4. Aguarde o GitHub Pages publicar a atualização e recarregue o site nos celulares.

## Notificações
O site pede permissão para notificar quando alguém entra na fila. Também há um botão para ativar notificações depois. A notificação depende do suporte/permissão do navegador e funciona melhor com o site aberto ou em uma aba em segundo plano. Notificação confiável com o site totalmente fechado exige Web Push, service worker e um serviço de envio no servidor; isso não está incluído nesta versão.

## Identidade e privacidade
Não há contas nem nomes. O identificador aleatório do navegador fica no armazenamento local daquele aparelho para reconhecer seu lugar na fila. Limpar os dados do navegador ou usar outro navegador/aparelho fará a pessoa aparecer como um novo participante. A fila é compartilhada e visível para todos que acessam o link.

## Acesso público
Este é um MVP temporário. Qualquer pessoa com o endereço pode ver e alterar os estados e entrar/sair da fila. Use apenas durante o encontro e depois desative ou exclua o projeto temporário. Nunca coloque chave `service_role` ou `secret` no `config.js`; mantenha somente a publishable/anon key.

## Segurança elétrica
O painel apenas organiza a comunicação; não controla a instalação e não impede o acionamento simultâneo. Se o disjuntor desarmar, não contornem a proteção nem insistam em religá-lo repetidamente. Peçam avaliação de um eletricista qualificado.
