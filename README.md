# Legacy Research

Laboratório independente de pesquisa macroeconômica: Brasil e mundo, com dados e métodos abertos.

**Site:** [legacyresearch.github.io](https://legacyresearch.github.io) · **Painel do Focus:** [legacyresearch.github.io/#focus](https://legacyresearch.github.io/#focus) · **LinkedIn:** [Legacy Research](https://www.linkedin.com/company/legacyresearch/)

![Boletim Focus: projeções do mercado](graficos/focus_post.png)

## Painel do Boletim Focus

Toda segunda-feira, um código em Python busca as projeções do [Boletim Focus](https://www.bcb.gov.br/publicacoes/focus) na API do Banco Central, guarda o histórico e gera os gráficos de **IPCA, Selic, câmbio e PIB**. O site lê esses arquivos e se atualiza sozinho.

| Arquivo | O que faz |
|---|---|
| `focus.py` | Busca as medianas na API do Banco Central (Olinda), salva o histórico e gera os gráficos do site |
| `focus_mobile.py` | Gera a versão para posts (fundo branco, letra grande) e a comparação de duas semanas |
| `.github/workflows/atualizar-focus.yml` | Roda os dois scripts toda segunda, ao meio-dia de Brasília |
| `dados/focus.csv` | Histórico das medianas diárias: indicador, data, ano de referência e mediana |
| `dados/focus_comparacao.csv` | Valores de agora e de duas semanas atrás, por indicador e ano |
| `dados/analises.json` | Textos da "Leitura da semana" que aparecem no painel |
| `graficos/` | Gráficos gerados (`*_focus.png`, `painel_focus.png` e `focus_post.png`) |
| `expectativas/` | Arquivo das "Expectativas da semana" |

### Como rodar no seu computador

```bash
pip install -r requirements.txt
python focus.py
python focus_mobile.py
```

### Metodologia

- Os valores são as **medianas diárias** das projeções do mercado publicadas pelo Banco Central.
- O relatório de segunda usa os dados até a sexta anterior. Por isso, a comparação de duas semanas usa o último dia com dado antes de cada relatório.
- As escalas dos gráficos têm um tamanho mínimo, para que mudanças pequenas não pareçam enormes.

## Teses do Mês

Cada mês, uma tese com regra de acerto, prazo e placar público: [legacyresearch.github.io/teses.html](https://legacyresearch.github.io/teses.html). O método completo de cada tese fica no repositório [legacy-research](https://github.com/LegacyResearch/legacy-research/tree/main/Teses).

| Arquivo | O que faz |
|---|---|
| `teses.html` | Página das teses: placar diário, radar de notícias e mapa |
| `teses.py` | Busca os fechamentos do dia no Yahoo Finance (Ibovespa, dólar e Nasdaq) e acrescenta no placar de cada tese |
| `.github/workflows/atualizar-teses.yml` | Roda o `teses.py` nos dias úteis, às 19h30 de Brasília |
| `dados/teses/<tese>/config.json` | Marco zero, prazo e regras da tese, escritos antes do resultado |
| `dados/teses/<tese>/placar.csv` | Um fechamento por dia desde o marco zero. A linha do marco zero nunca muda |
| `dados/teses/<tese>/radar.json` | Notícias a favor e contra a tese, atualizadas a cada 3 dias |

## Análise diária e team

A [Análise diária](https://legacyresearch.github.io/analise.html) mostra o Ibovespa em velas, a análise do pregão em páginas e o placar das teses da equipe. A equipe escreve tudo no **team** (`team.html`, com login); nada disso passa pelo código.

| Arquivo | O que faz |
|---|---|
| `analise.html` | Página pública: gráfico em velas, quadro da análise em páginas, teses do dia, placar e histórico |
| `team.html` | Área da equipe com login: registrar teses (travam às 10h), marcar teses livres e montar a análise do dia |
| `velas.py` | Busca as velas do Ibovespa no Yahoo Finance (diárias desde 2020 e de 1 hora dos últimos 6 meses) |
| `conferir.py` | Confere as teses de formato fixo com o fechamento do dia e grava acertou ou errou no banco |
| `.github/workflows/atualizar-velas.yml` | Roda os dois nos dias úteis, às 19h15 de Brasília |
| `dados/ibov/` | Velas do Ibovespa que o gráfico lê |
| `supabase/schema.sql` | Tabelas, trava das 10h e regras de acesso do banco (Supabase) |
| `vendor/` | Bibliotecas usadas pelas páginas (Lightweight Charts™ da TradingView e supabase-js) |

As teses e as análises ficam no Supabase. O site usa só a chave pública, e as regras do banco deixam o público apenas ler o que foi publicado. A chave secreta do robô conferente fica nos segredos do GitHub (`SUPABASE_SECRET_KEY`).

## Aviso

Conteúdo educacional. A Legacy Research não faz recomendação de investimento. A Legacy usa ferramentas de IA, incluindo o Claude, da Anthropic, para apoiar a pesquisa e o código. A análise e as opiniões são do time.
