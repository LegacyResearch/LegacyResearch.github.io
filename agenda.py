"""Robô dos indicadores: junta a agenda econômica da semana, de todos os países, e grava dados/agenda/semana.json.
O site filtra por país e importância; o glossário (o que cada sigla significa) fica em dados/agenda/glossario.json.

Fontes (todas gratuitas, sem chave):
  - IBGE, calendário oficial de divulgações (API v3): IPCA, PIB, PNAD, serviços, varejo, indústria.
  - Banco Central: Boletim Focus (toda segunda, 8h25) e Copom (datas em dados/agenda/copom.json, atualizado uma vez por ano).
  - Forex Factory (feed público da semana): EUA, zona do euro, Alemanha, Reino Unido, Japão, China, Canadá, Austrália, Suíça e Nova Zelândia, com projeção e anterior.
  - Focus (Banco Central): faixa das projeções (mín., máx., mediana e nº de instituições) para o IPCA e o IPCA-15.
Se uma fonte falhar, o robô segue com as outras e anota o problema no arquivo.
"""
import json, re, datetime as dt, urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

BRT = ZoneInfo("America/Sao_Paulo")
HOJE = dt.datetime.now(BRT).date()
SEG = HOJE - dt.timedelta(days=HOJE.weekday()); SEX = SEG + dt.timedelta(days=4)
PASTA = Path("dados/agenda"); PASTA.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "LegacyResearch-agenda/1.0 (+https://legacyresearch.github.io)"}

def baixar(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))

eventos, avisos = [], []

# ---------- IBGE ----------
IBGE_IMPORTANTES = [  # trecho do nome da pesquisa -> (nome curto, importância 1 a 3, chave do glossário)
    ("IPCA-15", ("IPCA-15", 3, "ipca15")), ("Índice Nacional de Preços ao Consumidor Amplo", ("IPCA", 3, "ipca")),
    ("Índice Nacional de Preços ao Consumidor", ("INPC", 2, "inpc")), ("Contas Nacionais Trimestrais", ("PIB", 3, "pib")),
    ("PNAD Contínua", ("Taxa de desemprego (PNAD)", 2, "pnad")), ("Pesquisa Mensal de Serviços", ("Volume de serviços (PMS)", 2, "pms")),
    ("Pesquisa Mensal de Comércio", ("Vendas no varejo (PMC)", 2, "pmc")), ("Pesquisa Industrial Mensal", ("Produção industrial (PIM)", 2, "pim")),
]
def campo(d, *nomes):
    for n in nomes:
        v = d.get(n) if isinstance(d, dict) else None
        if isinstance(v, dict): v = v.get("nome") or v.get("titulo")
        if v: return str(v)
    return ""
try:
    dados = baixar(f"https://servicodados.ibge.gov.br/api/v3/calendario/?de={SEG:%m-%d-%Y}&ate={SEX:%m-%d-%Y}&qtd=200")
    itens = dados.get("items", dados) if isinstance(dados, dict) else dados
    print("IBGE:", len(itens or []), "divulgações na semana")
    for it in itens or []:
        nome = campo(it, "titulo", "nome_produto", "produto", "nome")
        quando = campo(it, "data_divulgacao", "data", "dataDivulgacao")
        m = re.search(r"(\d{2})/(\d{2})/(\d{4})\s+(\d{2}):(\d{2})", quando)
        if not m: continue
        # a API do IBGE dá o horário em UTC (as divulgações das 9h de Brasília aparecem como 12:00)
        quando = dt.datetime(int(m[3]), int(m[2]), int(m[1]), int(m[4]), int(m[5]), tzinfo=dt.timezone.utc).astimezone(BRT)
        dia = quando.date()
        if not SEG <= dia <= SEX: continue
        for trecho, (curto, imp, ch) in IBGE_IMPORTANTES:
            if trecho.lower() in nome.lower():
                eventos.append({"dia": dia.isoformat(), "hora": quando.strftime("%H:%M"), "pais": "BR", "nome": curto, "detalhe": nome, "chave": ch, "imp": imp, "fonte": "IBGE"}); break
except Exception as e:
    avisos.append(f"IBGE fora do ar: {e}")

# ---------- Banco Central ----------
eventos.append({"dia": SEG.isoformat(), "hora": "08:25", "pais": "BR", "nome": "Boletim Focus", "chave": "focus", "imp": 2, "fonte": "Banco Central"})
try:
    copom = json.loads((PASTA / "copom.json").read_text(encoding="utf-8"))
    for c in copom:
        if SEG.isoformat() <= c["dia"] <= SEX.isoformat():
            eventos.append({"dia": c["dia"], "hora": c.get("hora", "18:30"), "pais": "BR", "nome": c["nome"], "chave": c.get("chave", "copom"), "imp": 3, "fonte": "Banco Central"})
except FileNotFoundError:
    avisos.append("Sem dados/agenda/copom.json: datas do Copom não entram.")
if not any(c["dia"] > HOJE.isoformat() for c in (json.loads((PASTA / "copom.json").read_text(encoding="utf-8")) if (PASTA / "copom.json").exists() else [])):
    avisos.append("Acabaram as datas do Copom em copom.json: colocar as do próximo ano.")

# ---------- Forex Factory (mundo) ----------
CHAVES = [(r"Non-Farm", "payroll"), (r"PPI", "ppi"), (r"CPI|Inflation", "cpi"), (r"PCE", "pce"), (r"Retail Sales", "varejo"), (r"PMI", "pmi"), (r"Unemployment Rate", "desemprego"), (r"Unemployment Claims|Jobless", "jobless"),
          (r"Federal Funds|FOMC Statement", "fomc"), (r"FOMC Press", "coletiva"), (r"Rate Decision|Cash Rate|Bank Rate|Policy Rate|Main Refinancing", "juros"), (r"Industrial Production", "prodind"),
          (r"Trade Balance", "balanca"), (r"Housing Starts", "housing"), (r"Crude Oil", "petroleo"), (r"ZEW", "zew"), (r"Ifo", "ifo"), (r"Philly Fed", "phillyfed"), (r"UoM", "michigan"), (r"Speaks", "fedspeech")]
def chave(t): return next((k for padrao, k in CHAVES if re.search(padrao, t)), "outro")
TRAD = [("Median CPI", "Inflação ao consumidor, mediana"), ("Trimmed CPI", "Inflação ao consumidor, aparada"), ("Core PPI", "Inflação ao produtor, núcleo"),
        ("Average Earnings Index", "Salário médio"), ("Claimant Count Change", "Novos pedidos de auxílio-desemprego"), ("Non-Farm Employment Change", "Payroll (vagas criadas fora do campo)"), ("Unemployment Claims", "Pedidos de seguro-desemprego"), ("Unemployment Rate", "Taxa de desemprego"),
        ("Core PCE Price Index", "Inflação PCE núcleo"), ("Core CPI", "Inflação ao consumidor, núcleo"), ("CPI", "Inflação ao consumidor"), ("PPI", "Inflação ao produtor"),
        ("Retail Sales", "Vendas no varejo"), ("GDP", "PIB"), ("Federal Funds Rate", "Decisão de juros do Fed"), ("FOMC Press Conference", "Entrevista do presidente do Fed"),
        ("FOMC Statement", "Comunicado do Fed"), ("FOMC Meeting Minutes", "Ata do Fed"), ("Main Refinancing Rate", "Decisão de juros do BCE"), ("Official Bank Rate", "Decisão de juros do Banco da Inglaterra"),
        ("BOJ Policy Rate", "Decisão de juros do Banco do Japão"), ("Overnight Rate", "Decisão de juros do Banco do Canadá"), ("Cash Rate", "Decisão de juros do Banco da Austrália"),
        ("Trade Balance", "Balança comercial"), ("Industrial Production", "Produção industrial"), ("Manufacturing PMI", "PMI industrial"), ("Services PMI", "PMI de serviços"),
        ("ISM Manufacturing PMI", "PMI industrial ISM"), ("ISM Services PMI", "PMI de serviços ISM"), ("German ZEW Economic Sentiment", "Sentimento econômico ZEW (Alemanha)"),
        ("German Ifo Business Climate", "Clima de negócios Ifo (Alemanha)"), ("Crude Oil Inventories", "Estoques de petróleo (EIA)"), ("Building Permits", "Licenças de construção"),
        ("Housing Starts", "Casas iniciadas"), ("UoM Consumer Sentiment", "Confiança do consumidor Michigan"), ("Consumer Sentiment", "Confiança do consumidor"), ("Consumer Confidence", "Confiança do consumidor"), ("WPI", "Inflação no atacado"), ("HMRC Payrolls Change", "Vagas com carteira (HMRC)"), ("Philly Fed Manufacturing Index", "Atividade do Fed da Filadélfia"),
        ("Bank Holiday", "Feriado bancário"), ("Speaks", "discursa")]
def traduz(t):
    for en, pt in TRAD:
        if en in t: return t.replace(en, pt).replace(" m/m", " (m/m)").replace(" y/y", " (a/a)").replace(" q/q", " (t/t)").replace("Prelim ", "").replace("Final ", "").replace("Flash ", "").replace("German ", "")
    return t
PAISES = {"USD": "EUA", "EUR": "EUR", "GBP": "RU", "JPY": "JAP", "CNY": "CHN", "CAD": "CAN", "AUD": "AUS", "CHF": "SUI", "NZD": "NZ"}
ALEMANHA = ("German",)   # o feed põe a Alemanha dentro do euro
try:
    for it in baixar("https://nfs.faireconomy.media/ff_calendar_thisweek.json"):
        if it.get("country") not in PAISES or it.get("impact") not in ("High", "Medium", "Low"): continue
        quando = dt.datetime.fromisoformat(it["date"]).astimezone(BRT)
        titulo = it.get("title", ""); pais = "ALE" if any(a in titulo for a in ALEMANHA) else PAISES[it["country"]]
        eventos.append({"dia": quando.date().isoformat(), "hora": quando.strftime("%H:%M"), "pais": pais, "nome": traduz(titulo), "detalhe": titulo, "chave": chave(titulo),
                        "imp": {"High": 3, "Medium": 2, "Low": 1}[it["impact"]], "atual": it.get("actual") or None, "proj": it.get("forecast") or None, "ant": it.get("previous") or None, "fonte": "Forex Factory"})
except Exception as e:
    avisos.append(f"Forex Factory fora do ar: {e}")

# ---------- Focus: faixa das projeções do IPCA (mensal) ----------
try:
    q = ("https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativaMercadoMensais"
         "?$filter=Indicador%20eq%20'IPCA'%20and%20baseCalculo%20eq%200&$orderby=Data%20desc&$top=3&$format=json&$select=Data,DataReferencia,Mediana,Minimo,Maximo,numeroRespondentes")
    for f in baixar(q).get("value", []):
        for e in eventos:
            if e["pais"] == "BR" and e["nome"].startswith("IPCA") and "faixa" not in e:
                br = lambda v: f"{v:.2f}%".replace(".", ",")
                e.update(proj=e.get("proj") or br(f["Mediana"]), faixa={"min": br(f["Minimo"]), "max": br(f["Maximo"]), "resp": f.get("numeroRespondentes"), "fonte": "Focus (Banco Central)"})
        break
except Exception as e:
    avisos.append(f"Focus fora do ar: {e}")

for i, e in enumerate(sorted(eventos, key=lambda e: (e["dia"], e["hora"], -e["imp"])), 1): e["id"] = i
eventos.sort(key=lambda e: e["id"])
br_num = lambda v: re.sub(r"(\d)\.(\d)", r"\1,\2", v) if isinstance(v, str) else v   # 0.3% -> 0,3%
for e in eventos:
    e.setdefault("chave", "outro"); e.setdefault("sigla", e["nome"].split(" ")[0])
    for k in ("atual", "proj", "ant"): e[k] = br_num(e.get(k))
saida = {"semana": SEG.isoformat(), "gerado": dt.datetime.now(BRT).isoformat(timespec="minutes"), "eventos": eventos, "avisos": avisos}
(PASTA / "semana.json").write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"{len(eventos)} indicadores na semana de {SEG:%d/%m}", *avisos, sep="\n")
