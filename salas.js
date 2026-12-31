// As dez salas do andar. col = coluna (0 a 4, da esquerda para a direita); fila = 'fundo' ou 'frente'.
// Só funciona a sala com ligada:true. As outras ficam apagadas, sem robôs; para ligar uma, acrescente ligada:true.
// Para trocar a função de uma sala, mude aqui. "agentes" são os robozinhos que trabalham nela.
const SALAS = [
 {id:'brasil', col:0, fila:'fundo', nome:'Brasil', cor:'#2FBF71', tela:'linha', agentes:['Analista Brasil'], st:'trab',
  faz:'Junta juros, inflação, câmbio, fiscal e o que mexeu com a bolsa no dia.', le:['Banco Central e IBGE', 'Boletim Focus', 'Fechamento da B3'], entrega:'Resumo do dia com fontes, depois do fechamento.', limite:'Não escreve a análise do pregão. Ela continua com o time.', leva:['noticias', 'O que saiu no Brasil']},
 {id:'mundo', col:1, fila:'fundo', nome:'Internacional', cor:'#4DA3FF', tela:'mapa', agentes:['Correspondente'], st:'trab',
  faz:'Acompanha Estados Unidos, Europa e China e diz o que pode chegar ao Brasil.', le:['Fed, BCE e banco central da China', 'Agenda econômica', 'Bolsas de fora'], entrega:'Três fatos do dia e a ligação de cada um com o Brasil.', limite:'Não usa notícia sem fonte com link.', leva:['noticias', 'O que saiu lá fora']},
 {id:'commod', col:2, fila:'fundo', nome:'Commodities', cor:'#E9A23B', tela:'barras', agentes:['Garimpeiro'], st:'trab',
  faz:'Segue petróleo, minério, ouro e grãos, com oferta, demanda e estoque.', le:['Relatórios de estoque de petróleo', 'Dados de importação da China', 'Preços diários'], entrega:'Tabela da semana e aviso quando um dado foge do normal.', limite:'Não diz se é hora de comprar ou vender.', leva:['teses', 'Dados para a Tese 02']},
 {id:'cripto', col:3, fila:'fundo', nome:'Criptomoedas', cor:'#B7E04A', tela:'moeda', agentes:['Vigia cripto'], st:'trab',
  faz:'Acompanha bitcoin, regras novas e o dinheiro que entra e sai dos fundos de cripto.', le:['Livecoins e Cointelegraph', 'Regras do Banco Central', 'Preço do dia'], entrega:'O que mudou no dia e se é preço, regra ou golpe.', limite:'Não indica moeda para comprar.', leva:['noticias', 'O que mexeu em cripto']},
 {id:'ia', col:4, fila:'fundo', nome:'IA e tecnologia', cor:'#9D7BFF', tela:'rede', agentes:['Radar de IA'], st:'pausa',
  faz:'Acompanha gastos das big techs, chips e resultados das empresas de IA.', le:['Balanços das empresas', 'Comunicados oficiais'], entrega:'Atualização do que mudou para a tese do Ouroboros.', limite:'Separa fato de projeção das empresas.', leva:['teses', 'Balanço para o Ouroboros']},
 {id:'noticias', ligada:true, col:0, fila:'frente', nome:'Notícias', cor:'#7A5CFF', tela:'jornal', agentes:['Repórter', 'Editor'], st:'trab',
  faz:'O Repórter lê as fontes e separa por assunto. O Editor corta repetição e propaganda. Os dois medem se cada indicador mexeu na bolsa e fecham uma conclusão só.', le:['InfoMoney, B3 Bora Investir e Agência Brasil', 'Livecoins e Cointelegraph', 'Banco Central, IBGE e Fed de St. Louis', 'Preços da bolsa e do dólar'], entrega:'Uma edição por dia, mandada em Conversas: Brasil, Internacional, Commodities e Criptomoedas.', limite:'Só título, fonte e link. A matéria se lê no site de quem escreveu.', leva:['noticias', 'Confere essa pra mim?']},
 {id:'teses', col:1, fila:'frente', nome:'Sala das teses', cor:'#FFB199', tela:'fios', agentes:['Guardião das teses'], st:'chama',
  faz:'Confere cada tese aberta contra as regras escritas antes do resultado.', le:['Regras de cada tese', 'Dados que as outras salas trazem'], entrega:'Situação da tese a cada 2 dias e aviso se uma regra de saída for tocada.', limite:'Não muda regra nem dá veredito antes do prazo.', leva:['reuniao', 'Tese pronta para revisar'],
  pede:'Falta decidir o gatilho de saída da Tese 02. Quer discutir com o time?'},
 {id:'mini', col:2, fila:'frente', nome:'Laboratório do mini', cor:'#35D0E0', tela:'velas', agentes:['Testador do ORB'], st:'trab',
  faz:'Roda os testes do ORB no mini índice e anota o que deu certo e o que deu errado.', le:['Pregões guardados', 'Regras congeladas do projeto'], entrega:'Resultado do teste com número de operações, custo e pior sequência.', limite:'Só simulação: não envia ordem para corretora.', leva:['reuniao', 'Resultado do teste']},
 {id:'site', col:3, fila:'frente', nome:'Site e oficina', cor:'#F277B5', tela:'codigo', agentes:['Zelador do site', 'Engenheiro'], st:'chama',
  faz:'Cuida do site, confere se os robôs de dados rodaram e sugere melhorias no escritório.', le:['Páginas do site', 'Registro das atualizações automáticas'], entrega:'Lista curta de consertos e ideias a cada 4 dias.', limite:'Mostra protótipo antes. Nada vai ao ar sem o seu sim.', leva:['mini', 'Página nova para testar'],
  pede:'Há uma melhoria de site em protótipo. Quer ver antes de publicar?'},
 {id:'reuniao', col:4, fila:'frente', nome:'Reunião dos agentes', cor:'#DCE6F5', tela:'pauta', agentes:[], st:'livre',
  faz:'Os agentes cruzam o que acharam e apontam onde discordam.', le:['O material de todas as salas'], entrega:'Uma página: no que concordam, no que discordam e o que falta saber.', limite:'A decisão sobe para o time, no 2º andar.'}
];
