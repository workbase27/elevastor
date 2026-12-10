Elevastor — versão em HTML, CSS e JavaScript puros.
Abra o arquivo index.html no navegador (duplo clique). Não precisa instalar nada.
- index.html : estrutura de todas as telas (página inicial, entrar, criar conta, painel)
- style.css  : visual
- script.js  : página inicial (formulário "Comprar acesso"), "Lembrar de mim", "Entrar com Google" e navegação entre telas
- assets/    : imagens
Após entrar ou cadastrar, abre-se o painel (index.html#dashboard).
- dashboard.js : telas do painel (Chamados e OS, Agenda, Clientes, QR Codes, Contratos, Perfil, Configurações)
- qrcode.js : gerador de QR Code (funciona sem internet)
- animated-list.js : lista animada do card "Acompanhe chamadas em tempo real" (port em JS puro do componente Animated List do shadcn; ajuste os itens no HTML, bloco data-animated-list, e o intervalo em data-delay)
- loading.js : tela de carregamento inicial ("Carregando..."), removida sozinha quando a página termina de carregar
Cada elevador tem um QR Code que abre index.html#abrir/EL-XXX para registrar um chamado.
Dados de exemplo: ao abrir uma conta nova (ou ainda vazia), o painel já vem preenchido com dados fictícios: 8 clientes, 18 elevadores, 22 chamados de todas as prioridades (abertos e resolvidos, pelo painel e pelo QR Code), visitas na agenda da semana passada, atual e próximas, e 8 contratos (pagos, a vencer e atrasados). As datas são calculadas a partir do dia atual. Para recomeçar do zero, use Configurações > Apagar todos os dados; para recarregar os exemplos, Configurações > Carregar dados de exemplo. Os dados ficam no navegador, separados por conta (exporte em Configurações para ter uma cópia).
- demo-data.js : gerador dos dados fictícios

Página inicial
- O formulário "Comprar acesso" (topo e final da página) leva para "Criar conta" já com nome e e-mail preenchidos.
- "Lembrar de mim" desmarcado: a sessão termina ao fechar a aba.
- Na página inicial, as animações seguem o scroll em tempo real: rolar para baixo revela os elementos, rolar para cima desfaz na mesma proporção (parar no meio deixa o elemento no meio). A tela de acesso tem uma entrada curta e suave. Com "reduzir movimento" ativado no sistema, tudo aparece já na posição final.
- Seção 2 (cartões em carvão): os botões 7d, 30d e 12m do cartão branco trocam o gráfico e o valor faturado (valores ilustrativos, edite em script.js).

Modo escuro
- Em Configurações > Aparência, escolha Claro ou Escuro. Vale só para o painel (área interna) e fica salvo por conta.

Entrar com Google
- Vem desativado. Para ativar, crie um "ID do cliente OAuth" (tipo Aplicativo da Web) no Google Cloud Console,
  autorize o endereço onde o site será publicado e cole o ID em GOOGLE_CLIENT_ID, no início do script.js.
- O login com Google só funciona com o site aberto por um endereço http(s), não pelo arquivo local.
- Avaliações: os cartões rolam sozinhos devagar e param quando o mouse está em cima; dá para arrastar ou usar as setas do teclado.
- Dúvidas frequentes: clique em cada pergunta para abrir ou fechar a resposta.
- Rodapé: os links do Instagram, LinkedIn e WhatsApp estão como "#". Troque pelos endereços reais no index.html.

Tela de carregamento
- Aparece no carregamento inicial com fundo preto 30% e some sozinha ao fim do carregamento (com limite de segurança de 8 s).
- A mesma tela aparece nas ações: login ("Organizando sua conta..."), cadastro ("Preparando sua conta..."), cadastro de elevador e QR Code ("Gerando QR Code...") e demais inclusões ("Salvando informações...", "Criando contrato..." etc.). Fica na tela enquanto a ação é processada, espera 1 s após a conclusão e sai com transição de opacidade. Não aparece na troca de telas.
- Durante uma ação a tela impede cliques duplicados; em caso de erro ela sai e um aviso é exibido.

Elevadores
- No menu "..." de cada elevador: "Baixar QR Code" (PNG) e "Copiar link" (link exclusivo do elevador).
- É apenas visual: não bloqueia cliques, rolagem nem navegação. HTML no topo do index.html, estilos na seção "Tela de carregamento" do style.css e lógica em loading.js.

Blog e página 404
- blog.html : blog da Elevastor (texto institucional, artigos em destaque e seções de Manutenção preventiva, Segurança, Conservação, Tecnologia e Gestão). Acesse pelo menu "Blog" ou pelo rodapé.
- 404.html : página "não encontrada". Servidores como Netlify, Vercel e GitHub Pages usam esse arquivo automaticamente para endereços inexistentes.
- pages.css : estilos das duas páginas (o restante vem de style.css).
- drag-carousel.js : arraste horizontal com inércia, compartilhado entre as Avaliações da página inicial e os destaques do blog (blog.js).


Integração Supabase
- O projeto usa Supabase Auth para cadastro, login, sessão, recuperação de senha e OAuth Google (configure o provedor Google no painel Supabase para habilitá-lo).
- O arquivo supabase-integration.js conecta o navegador ao projeto Supabase usando a publishable key; ela é própria para cliente público. Nunca coloque service_role/secret key no frontend.
- Os dados operacionais da conta são sincronizados com a nuvem em user_settings.preferences.appData, isolados por usuário via RLS. O armazenamento local permanece como cache para manter o painel atual.
- Leads do site são gravados em public.leads e solicitações de suporte em public.support_requests.
- Configure Authentication > URL Configuration com o domínio publicado e URLs de redirecionamento correspondentes. Em ambiente local, use um servidor HTTP(S), não abra o HTML por file://.
