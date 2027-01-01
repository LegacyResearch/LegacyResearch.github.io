"""Os dois robôs de notícias da Legacy. Rodam sozinhos no GitHub, sem usar o Claude.

  Repórter: lê as fontes, junta o que saiu nas últimas 26 horas e separa em Brasil, Internacional, Commodities e Criptomoedas.
  Editor:   tira repetição, propaganda e assunto que não mexe com mercado, dá uma nota a cada notícia, diz por que ela importa e fecha o relatório.

As decisões seguem as regras escritas aqui embaixo, então dá para conferir e mudar cada uma. O relatório guarda só título, link e fonte:
o texto da matéria fica no site de quem escreveu.

A edição vai para a tabela "noticias" do Supabase. A Sala da Legacy recebe na hora e mostra como mensagem do Robô das Notícias.
O horário vem da tabela "robo_config": o time muda pela própria conversa. O GitHub chama este programa a cada 15 minutos;
ele só trabalha se já passou do horário e a edição do dia ainda não existe.

Uso:  python noticias.py                 (edição de verdade)
      python noticias.py --agora         (não espera o horário)
      python noticias.py --refazer       (troca a edição de hoje, sem avisar de novo)
      python noticias.py --ensaio        (lê tudo de verdade e mostra o resultado, sem gravar nem avisar ninguém)
      python noticias.py --teste PASTA   (lê os RSS de uma pasta, para testar sem internet)

As matérias de mercado, a mesa do redator e a conferência dos textos estão em materias.py.
"""
import csv, datetime as dt, email.utils, hashlib, html, json, os, re, sys, time, unicodedata, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from zoneinfo import ZoneInfo

import indicadores as indic
import materias
import pregao

BRT = ZoneInfo("America/Sao_Paulo")
RAIZ = Path(__file__).resolve().parent
SAIDA = RAIZ / "dados" / "noticias"      # só no teste; a edição de verdade vai para o banco
UA = {"User-Agent": "LegacyResearch-noticias/1.0 (+https://legacyresearch.github.io)"}
JANELA_H, POR_TOPICO, NOTA_MINIMA = 26, 4, 3

# ---------- Repórter: onde ele lê ----------
# topico = assunto da fonte inteira; None = o robô decide pelo título
FONTES = [
    ("InfoMoney", "https://www.infomoney.com.br/feed/", None),
    ("InfoMoney", "https://www.infomoney.com.br/tudo-sobre/commodities/feed/", "commodities"),
    ("InfoMoney", "https://www.infomoney.com.br/tudo-sobre/petroleo/feed/", None),
    ("B3 Bora Investir", "https://borainvestir.b3.com.br/feed/", None),
    ("Agência Brasil", "https://agenciabrasil.ebc.com.br/rss/economia/feed.xml", "brasil"),
    ("Livecoins", "https://livecoins.com.br/feed/", "cripto"),
    ("Cointelegraph Brasil", "https://cointelegraph.com.br/rss", "cripto"),
]
# O Investing.com tem RSS, mas os termos dele pedem autorização por escrito para mostrar o conteúdo em outro site.
# Quando a Legacy tiver essa autorização, é só mudar para True.
INVESTING_AUTORIZADO = False
if INVESTING_AUTORIZADO:
    FONTES += [("Investing.com", "https://br.investing.com/rss/news_14.rss", None), ("Investing.com", "https://br.investing.com/rss/news_11.rss", "commodities"),
               ("Investing.com", "https://br.investing.com/rss/news_301.rss", "cripto")]

# ---------- o discernimento do Editor: tema, nota e por que importa ----------
# (o que procurar no título, tema, assunto, nota, por que importa)
TEMAS = [
    (r"copom|selic|taxa de juros|juros (sobe|cai|futuros)", "Juros no Brasil", "brasil", 6, "Juros mudam o preço das ações, da renda fixa e do dólar."),
    (r"ipca|inflacao|igp-m", "Inflação", "brasil", 6, "Inflação guia o próximo passo do Banco Central nos juros."),
    (r"\bfed\b|fomc|payroll|juros nos eua|treasur", "Juros nos EUA", "internacional", 6, "Juros americanos puxam ou soltam dinheiro de países como o Brasil."),
    (r"\bpib\b", "Crescimento", "brasil", 6, "Mostra se a economia está acelerando ou perdendo força."),
    (r"(regra|\blei\b|cerco|receita federal|banco central|confisc|licenca).*(cripto|ativos virtuais|bitcoin)|(cripto|ativos virtuais).*(regra|\blei\b)", "Regras de cripto", "cripto", 5, "Regra nova muda o que corretoras e investidores podem fazer."),
    (r"bitcoin|ethereum|\betfs? de cripto|cripto|ativos virtuais|stablecoin|blockchain", "Criptomoedas", "cripto", 4, "Costuma mostrar quanto risco o investidor topa correr."),
    (r"petrol|brent|opep|gasolina|diesel|combustive|petrobras|bpd", "Petróleo e combustíveis", "commodities", 5, "Mexe com a Petrobras e com os combustíveis, que entram na inflação."),
    (r"minerio|\baco\b|vale3|da vale\b|siderurg", "Minério e aço", "commodities", 5, "Pesa na Vale e nas siderúrgicas, que são grandes no Ibovespa."),
    (r"\bouro\b|\bprata\b", "Ouro", "commodities", 4, "Costuma subir quando o mercado procura proteção."),
    (r"\bsoja\b|\bmilho\b|\bcafe\b|\bsafras?\b|\bboi\b|\bacucar\b", "Agro", "commodities", 4, "Afeta exportação, preço dos alimentos e as empresas do agro."),
    (r"tarifa|tarifac|sancoes|guerra comercial|veto a venda|proibe carros|veiculos chineses", "Comércio entre países", "internacional", 5, "Barreiras mudam quem vende para quem e podem abrir ou fechar espaço para o Brasil."),
    (r"\bchina\b|chines|pequim", "China", "internacional", 5, "A China é a maior compradora do que o Brasil exporta."),
    (r"guerra|ataque|tregua|cessar-fogo|\bira\b|ucrania|russia|israel|venezuela|cuba\b", "Tensão entre países", "internacional", 4, "Tensão lá fora costuma mexer com petróleo, dólar e ouro."),
    (r"fiscal|orcamento|arrecada|superavit|deficit|desonera|divida publica|imposto", "Contas do governo", "brasil", 5, "As contas públicas influenciam os juros longos e o dólar."),
    (r"emprego|caged|pnad", "Emprego", "brasil", 5, "Emprego fraco esfria a economia; forte demais pressiona a inflação."),
    (r"ibovespa|\bbolsa\b|\bdolar\b|\bb3\b", "Bolsa e dólar", "brasil", 5, "É o retrato de como o mercado fechou."),
    (r"nasdaq|s&p|wall street|zona do euro|\bbce\b|big tech|nvidia", "Mercados de fora", "internacional", 4, "O humor lá fora costuma abrir o dia aqui."),
    (r"\blci\b|\blca\b|renda fixa|tributari", "Regras para investir", "brasil", 3, "Muda quanto sobra para quem investe."),
    (r"\blula\b|congresso|\bstf\b|ministro da fazenda|governo federal", "Política", "brasil", 2, "Só pesa no mercado se virar gasto, imposto ou regra nova."),
]
# assuntos que não entram, mesmo que falem de dinheiro
CORTES = [
    (r"goleiro|futebol|jogador|boxead|\bboxe\b|\batletas?\b|\bufc\b|morre aos|mega da virada|\bfilmes?\b|celebridade|reveillon|fogos|show(s)?\b|loteria|mega-sena|horoscopo|novela|bbb\b", "não é de mercado"),
    (r"quanto (renderam|rende)|onde investir|veja (como|onde)|onde estao as oportunidades|imersao|curso|dominar a tecnica|feriados|folgas|passo a passo|o que esperar de etfs", "serviço ou propaganda"),
]
NOMES = {"brasil": "Brasil", "internacional": "Internacional", "commodities": "Commodities", "cripto": "Criptomoedas"}
VAZIAS = set("a o as os de da do das dos em no na nos nas e ou para por com sem que se um uma ao aos mais menos sobre apos ate como diz veja contra entre".split())


def limpo(t):
    return unicodedata.normalize("NFD", t.lower()).encode("ascii", "ignore").decode()


def raizes(t):
    return {p[:6] for p in re.findall(r"[a-z0-9]+", limpo(t)) if p not in VAZIAS and len(p) > 2}


def link_limpo(u):
    u = re.sub(r"[?#].*$", "", u.strip())
    return u if u.startswith("https://") else None      # nada de link estranho dentro do site


def reporter(agora, pasta_teste=None):
    """Lê as fontes e devolve as notícias da janela, com os avisos do que falhou."""
    achados, avisos, desde = [], [], agora - dt.timedelta(hours=JANELA_H)
    for i, (fonte, url, topico) in enumerate(FONTES):
        try:
            if pasta_teste:
                arq = Path(pasta_teste) / f"{i}.xml"
                if not arq.exists():
                    continue
                bruto = arq.read_bytes()
            else:
                with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                    bruto = r.read(5_000_000)
            if b"<!ENTITY" in bruto[:2000]:
                raise ValueError("arquivo com entidades, não abro")
            for it in ET.fromstring(bruto).iter("item"):
                titulo = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html.unescape(it.findtext("title") or ""))).strip()
                link = link_limpo(it.findtext("link") or "")
                try:
                    quando = email.utils.parsedate_to_datetime(it.findtext("pubDate"))
                    quando = quando if quando.tzinfo else quando.replace(tzinfo=dt.timezone.utc)
                except (TypeError, ValueError):
                    continue
                if titulo and link and desde <= quando <= agora:
                    cru = it.findtext("{http://purl.org/rss/1.0/modules/content/}encoded") or it.findtext("description") or ""
                    corpo = re.sub(r"\s+", " ", html.unescape(re.sub(r"<(script|style|figure|table)\b.*?</\1>|<[^>]+>", " ", cru, flags=re.S | re.I))).strip()
                    achados.append({"corpo": re.sub(r"(O post|The post) .*$", "", corpo)[:4500], "t": titulo[:220], "url": link, "fonte": fonte, "quando": quando, "topico": topico})
        except Exception as e:
            avisos.append(f"{fonte} não respondeu ({type(e).__name__})")
    return achados, avisos


def editor(achados):
    """Junta repetidas, corta o que não serve, dá nota e escolhe o assunto."""
    unicos, vistos = [], set()
    for n in sorted(achados, key=lambda n: n["quando"]):
        if n["url"] not in vistos:
            vistos.add(n["url"]); unicos.append(n)
    grupos = []
    for n in unicos:                                   # mesma notícia em fontes diferentes vira uma só, com os dois links
        r = raizes(n["t"])
        for g in grupos:
            if len(r & g["r"]) / max(1, min(len(r), len(g["r"]))) >= .6:
                g["itens"].append(n); break
        else:
            grupos.append({"r": r, "itens": [n]})
    topicos, cortadas = {k: [] for k in NOMES}, []
    for g in grupos:
        n, alvo = g["itens"][0], limpo(g["itens"][0]["t"])
        motivo = next((m for p, m in CORTES if re.search(p, alvo)), None)
        temas = [t for t in TEMAS if re.search(t[0], alvo)]
        if motivo or not temas:
            cortadas.append({"t": n["t"], "fonte": n["fonte"], "motivo": motivo or "não mexe com o mercado"}); continue
        # notícia de cripto fica em cripto mesmo que cite Banco Central; nas outras, vale o tema de maior nota
        cripto = next((t for t in temas if t[2] == "cripto"), None)
        tema = cripto or max(temas, key=lambda t: (t[2] == n["topico"], t[3]))      # se a fonte é de um assunto só, ele tem preferência
        fontes = list({i["fonte"]: {"nome": i["fonte"], "url": i["url"]} for i in g["itens"]}.values())
        nota = min(10, tema[3] + min(2, len(temas) - 1) + 2 * (len(fontes) - 1) + (1 if re.search(r"\d+([.,]\d+)?\s?%|(us|r)\$", alvo) else 0))
        if nota < NOTA_MINIMA:
            cortadas.append({"t": n["t"], "fonte": n["fonte"], "motivo": "pouco peso hoje"}); continue
        topicos[tema[2]].append({"id": hashlib.sha1(n["url"].encode()).hexdigest()[:10], "_corpo": [f"[{i['fonte']}] {i['corpo']}" for i in g["itens"][:3]], "t": n["t"], "hora": n["quando"].astimezone(BRT).strftime("%d/%m %H:%M"), "tema": tema[1], "porque": tema[4], "nota": nota, "fontes": fontes})
    for k in topicos:
        topicos[k].sort(key=lambda n: -n["nota"])
        for n in topicos[k][POR_TOPICO:]:
            cortadas.append({"t": n["t"], "fonte": n["fontes"][0]["nome"], "motivo": "passou do limite do assunto"})
        topicos[k] = topicos[k][:POR_TOPICO]
    return topicos, cortadas, len(unicos) - len(grupos)


def banco(metodo, caminho, corpo=None):
    """Fala com o Supabase pela chave secreta, que fica só nos segredos do GitHub."""
    base, chave = os.environ.get("SUPABASE_URL", "").rstrip("/"), os.environ.get("SUPABASE_SECRET_KEY", "")
    if not (base and chave):
        sys.exit("Faltam SUPABASE_URL e SUPABASE_SECRET_KEY nos segredos do GitHub.")
    cab = {"apikey": chave, "Content-Type": "application/json", "Prefer": "return=minimal"}
    if chave.startswith("ey"):                      # chave no formato antigo também vai no Authorization
        cab["Authorization"] = f"Bearer {chave}"
    req = urllib.request.Request(f"{base}/rest/v1/{caminho}", method=metodo, headers=cab, data=json.dumps(corpo, ensure_ascii=False).encode() if corpo is not None else None)
    with urllib.request.urlopen(req, timeout=30) as r:
        t = r.read()
        return json.loads(t) if t else None


def numeros(dia):
    """Últimos fechamentos. Se o Yahoo falhar, usa o que o robô das teses já guardou."""
    lista = [("Ibovespa", "^BVSP", 0), ("Dólar", "BRL=X", 2), ("S&P 500", "^GSPC", 0), ("Nasdaq", "^IXIC", 0), ("Petróleo Brent", "BZ=F", 2), ("Ouro", "GC=F", 0), ("Bitcoin", "BTC-USD", 0)]
    saida = []
    try:
        import yfinance as yf
        for nome, tk, casas in lista:
            f = yf.Ticker(tk).history(period="7d")["Close"].dropna()
            if len(f) > 1:
                saida.append({"nome": nome, "valor": round(float(f.iloc[-1]), casas), "casas": casas, "var": round((f.iloc[-1] / f.iloc[-2] - 1) * 100, 2), "dia": f.index[-1].date().isoformat()})
    except Exception as e:
        print("Yahoo:", e, file=sys.stderr)
    if not saida:
        try:
            a, b = [x for x in csv.DictReader(open(RAIZ / "dados/teses/ouroboros/placar.csv", encoding="utf-8")) if x["data"] <= dia][-2:]
            for nome, c, casas in (("Ibovespa", "ibov", 0), ("Dólar", "usd", 2), ("Nasdaq", "nasdaq", 0)):
                saida.append({"nome": nome, "valor": round(float(b[c]), casas), "casas": casas, "var": round((float(b[c]) / float(a[c]) - 1) * 100, 2), "dia": b["data"]})
        except Exception as e:
            print("placar:", e, file=sys.stderr)
    return saida


def abertura(topicos):
    """Duas ou três frases, montadas pelas regras."""
    cheios = [(k, v) for k, v in topicos.items() if v]
    if not cheios:
        return "Nenhuma notícia passou no filtro. As fontes estavam paradas ou só trouxeram assunto que não mexe com o mercado."
    total, conta = sum(len(v) for _, v in cheios), {}
    for _, v in cheios:
        for n in v:
            conta[n["tema"]] = conta.get(n["tema"], 0) + 1
    tema, q = max(conta.items(), key=lambda x: x[1])
    frase = f"Mais {total} notícias nesta edição." if total > 1 else "Mais uma notícia nesta edição."
    if q > 1:
        frase += f" O assunto que mais apareceu foi {tema.lower() if tema not in ('China',) else tema}, com {q}."
    vazios = [NOMES[k] for k, v in topicos.items() if not v]
    return frase + (f" Nada relevante em {' e '.join(vazios)}." if vazios else "")


def mesa(dia, topicos, alvo):
    """Deixa o material para o redator e espera os textos: até o horário, e no mínimo 15 minutos."""
    banco("DELETE", f"noticias_rascunho?dia=lte.{dia}")
    banco("POST", "noticias_rascunho", {"dia": dia, "material": materias.material(topicos)})
    limite, textos = max(alvo, dt.datetime.now(BRT) + dt.timedelta(minutes=15)), None
    while True:
        agora = dt.datetime.now(BRT)
        if not textos:
            l = banco("GET", f"noticias_rascunho?dia=eq.{dia}&select=textos")
            textos = l[0]["textos"] if l else None
        if agora >= limite or (textos and agora >= alvo):
            break
        time.sleep(20)
    banco("DELETE", f"noticias_rascunho?dia=lte.{dia}")
    return textos


def bloco_indicadores(dia, achados, avisos, teste):
    """Indicadores do dia (ou do último pregão, se a bolsa não abriu) e, às segundas, o Focus."""
    titulos = [{**a, "limpo": limpo(a["t"])} for a in achados]
    if teste:
        arq, vistos = Path(teste) / "indicadores.json", {}
        velas = ((*indic.velas_site(), indic.fechamentos()), None)
        ref = json.loads(arq.read_text(encoding="utf-8")) if arq.exists() else {"dia": dia, "lista": []}
        dia_ref, lista = ref["dia"], ref["lista"]
    else:
        velas, dia_ref = None, dia
        ultima = banco("GET", f"noticias?dia=lt.{dia}&select=dados&order=dia.desc&limit=1")
        novos, vistos = indic.resultados(ultima[0]["dados"].get("vistos") if ultima else None, avisos)
        lista = indic.do_dia(dia, novos, titulos)
        try:
            ib = indic.velas_yahoo("^BVSP")
            pregao = max(t.date().isoformat() for t, _ in ib[0] if t.date().isoformat() <= dia)
            if pregao != dia and not lista and ultima and ultima[0]["dados"].get("indicadores"):      # sem pregão e sem novidade: repete o último, avisando o dia
                return {"dia": ultima[0]["dados"].get("indicadores_dia", pregao), "lista": ultima[0]["dados"]["indicadores"], "vistos": vistos}
        except Exception as e:
            print("velas:", e, file=sys.stderr)
    return {"dia": dia_ref, "lista": indic.analisar(dia_ref, lista, velas) if lista else [], "vistos": vistos}


def principal():
    teste = sys.argv[sys.argv.index("--teste") + 1] if "--teste" in sys.argv else None
    agora = dt.datetime.fromisoformat(os.environ["AGORA"]) if teste and os.environ.get("AGORA") else dt.datetime.now(BRT)
    dia = agora.astimezone(BRT).date().isoformat()
    ensaio, refaz = "--ensaio" in sys.argv, "--refazer" in sys.argv
    if not teste and not ensaio:
        conf = banco("GET", "robo_config?id=eq.1&select=hora")
        hora = (conf[0]["hora"] if conf else "19:00")[:5]
        # o GitHub atrasa horas para chamar: quem chega antes do horário espera aqui, relendo o horário a cada 5 minutos.
        # 40 minutos antes, o robô já colhe as notícias e deixa o material na mesa do redator
        fim = agora + dt.timedelta(hours=5, minutes=25)
        while True:
            if not refaz and banco("GET", f"noticias?dia=eq.{dia}&select=dia"):
                print("A edição de hoje já saiu."); return
            alvo = agora.replace(hour=int(hora[:2]), minute=int(hora[3:5]), second=0, microsecond=0)
            if "--agora" in sys.argv or refaz or agora >= alvo - dt.timedelta(minutes=40):
                break
            if alvo > fim:
                print(f"Ainda não são {hora}, e falta muito: a próxima chamada cuida."); return
            time.sleep(min(300, max(5, (alvo - dt.timedelta(minutes=40) - agora).total_seconds() + 1)))
            agora = dt.datetime.now(BRT)
            conf = banco("GET", "robo_config?id=eq.1&select=hora")
            hora = (conf[0]["hora"] if conf else "19:00")[:5]
    achados, avisos = reporter(agora, teste)
    if not achados and avisos:
        sys.exit("Nenhuma fonte respondeu: " + "; ".join(avisos))      # não publica relatório vazio por falha de internet
    topicos, cortadas, repetidas = editor(achados)
    if not teste and not ensaio and "--agora" not in sys.argv and not os.environ.get("LEGACY_IA_CHAVE"):
        try:
            materias.aplicar(topicos, mesa(dia, topicos, agora if refaz else max(alvo, agora)))
        except Exception as e:
            avisos.append(f"Redação: {type(e).__name__}")      # sem os textos, a edição sai do mesmo jeito
        agora = dt.datetime.now(BRT)
    try:
        mats, graf, resumo = materias.mercado(dia, materias.buscar() if not teste else {})
    except Exception as e:
        mats, graf, resumo = [], {}, ""
        avisos.append(f"Mercado: não deu para escrever ({type(e).__name__})")
    for n in (x for l in topicos.values() for x in l):
        n["ativo"], n["contexto"] = materias.contexto(n["tema"], graf, dia)
    escritas = materias.redacao(topicos, avisos)
    ind = bloco_indicadores(dia, achados, avisos, teste)
    foco = indic.focus(dia, avisos, so_arquivo=bool(teste)) if dt.date.fromisoformat(dia).weekday() == 0 else None
    preg = None
    if not teste:
        try:
            preg = pregao.resumo(agora.astimezone(BRT))
        except Exception as e:
            avisos.append(f"Pregão: a fonte de preços não respondeu ({type(e).__name__})")
    campeas = sorted(((-v[0]["nota"], i, k) for i, (k, v) in enumerate(topicos.items()) if v))[:3]      # empate: Brasil primeiro
    rel = {"dia": dia, "gerado": agora.astimezone(BRT).isoformat(timespec="minutes"), "teste": bool(teste), "abertura": (resumo + " " if resumo else "") + abertura(topicos), "escrita_por": "IA" if escritas else "regras", "escritas": escritas, "materias": mats, "graficos": graf,
           "destaques": [{"topico": k, **topicos[k][0]} for *_, k in campeas], "topicos": topicos, "pregao": preg, "numeros": numeros(dia), "indicadores": ind["lista"], "indicadores_dia": ind["dia"], "vistos": ind["vistos"], "focus": foco,
           "bastidores": {"lidas": len(achados), "repetidas": repetidas, "cortadas": cortadas, "avisos": avisos, "fontes": sorted({a["fonte"] for a in achados})}}
    if teste:
        SAIDA.mkdir(parents=True, exist_ok=True)
        (SAIDA / f"{dia}.json").write_text(json.dumps(rel, ensure_ascii=False, indent=1), encoding="utf-8")
        (SAIDA / "indice.json").write_text(json.dumps(sorted((p.stem for p in SAIDA.glob("20*.json")), reverse=True)), encoding="utf-8")
    elif ensaio:
        print(json.dumps({k: v for k, v in rel.items() if k != "vistos"}, ensure_ascii=False, indent=1))
    elif refaz:                                       # troca a edição do dia, sem avisar de novo
        banco("PATCH", f"noticias?dia=eq.{dia}", {"dados": rel})
    else:
        banco("POST", "noticias", {"dia": dia, "dados": rel})
    print(f"{dia}: {len(achados)} lidas, {sum(map(len, topicos.values()))} no relatório, {len(cortadas)} cortadas, {len(avisos)} avisos")


if __name__ == "__main__":
    principal()
