# Banho Livre

Painel web temporário para compartilhar a situação de quatro chuveiros em tempo real.

## O que tem
- Quatro suítes, sem cadastro ou identificação de pessoas.
- Botão para começar o banho e liberar o banheiro.
- Avatar ilustrado com animação de banho.
- Atualização automática entre celulares usando Supabase Realtime.
- Interface adaptada para celular.

## 1. Criar o banco compartilhado
1. Crie um projeto em https://supabase.com/.
2. Abra o **SQL Editor** no painel do Supabase.
3. Cole e execute todo o conteúdo de `supabase.sql`.

## 2. Configurar o site
1. No Supabase, abra **Project Settings → API** (ou a área de conexão do projeto).
2. Copie a Project URL e a chave pública/anon.
3. Abra `config.js` e substitua os dois textos `COLE_...` pelos valores copiados.

Use somente a chave pública (`anon`/publishable). Nunca coloque `service_role` ou uma chave `secret` no site.

## 3. Publicar no GitHub Pages
1. Crie um repositório no GitHub.
2. Envie os arquivos desta pasta para a raiz do repositório.
3. Abra **Settings → Pages**.
4. Em **Build and deployment**, escolha **Deploy from a branch**, selecione `main` e `/ (root)`.
5. Salve e aguarde a publicação. Compartilhe o endereço `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

## Importante sobre o acesso
Este MVP foi pensado para um grupo pequeno e temporário. Sem login, qualquer pessoa que tenha o endereço poderá mudar o status. Não armazene dados pessoais. Ao terminar o encontro, desative ou exclua o projeto Supabase e, se quiser, torne o repositório privado ou remova-o.

## Limitação importante
O painel é apenas um aviso colaborativo. Não controla a instalação elétrica, não impede dois chuveiros de serem ligados e não substitui a avaliação de um eletricista. Se o disjuntor desarma, não tentem contornar a proteção nem insistam em religá-lo repetidamente; peçam a um adulto responsável para chamar um profissional qualificado.
