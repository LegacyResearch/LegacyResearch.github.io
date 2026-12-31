"""O básico do pregão para o Robô das Notícias: como fechou, máxima, mínima, mês e ano. Só conta, sem IA.
A análise a fundo do pregão fica para outro robô."""
import datetime as dt

FIXOS = {"01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-24", "12-25", "12-31"}
FIM = "18:15"      # antes disso o pregão ainda pode estar aberto


def pascoa(a):
    g, c = a % 19, a // 100
    h = (c - c // 4 - (8 * c + 13) // 25 + 19 * g + 15) % 30
    i = h - (h // 28) * (1 - (29 // (h + 1)) * ((21 - g) // 11))
    l = i - (a + a // 4 + i + 2 - c + c // 4) % 7
    m = 3 + (l + 40) // 44
    return dt.date(a, m, l + 28 - 31 * (m // 4))


def tem_pregao(d):
    if d.month == 12 and d.day >= 29 and d.weekday() == 4:      # 31/12 caiu no fim de semana: a B3 fecha na sexta
        return False
    return d.weekday() < 5 and d.strftime("%m-%d") not in FIXOS and (d - pascoa(d.year)).days not in (-48, -47, -2, 60)


def numero(v, casas=0):
    return f"{v:,.{casas}f}".replace(",", "x").replace(".", ",").replace("x", ".")


def montar(velas, agora):
    """velas: [(data, abertura, máxima, mínima, fechamento)] em ordem. Devolve os números e a frase pronta."""
    hoje = agora.date()
    velas = [v for v in velas if v[0] <= hoje]
    if len(velas) < 2:
        return None
    d, _, mx, mn, c = velas[-1]
    ant = velas[-2][4]
    var = lambda base: round((c / base - 1) * 100, 2)
    antes = lambda f: next((v[4] for v in reversed(velas) if f(v[0])), None)
    mes, ano = antes(lambda x: (x.year, x.month) < (d.year, d.month)), antes(lambda x: x.year < d.year)
    v, parcial = var(ant), d == hoje and agora.strftime("%H:%M") < FIM
    p = numero(abs(v), 2) + "%"
    if parcial:
        frase = f"Até agora, o Ibovespa {'está parado' if not v else ('sobe ' if v > 0 else 'cai ') + p}, aos {numero(c)} pontos."
    else:
        frase = f"O Ibovespa fechou {'estável' if not v else ('em alta de ' if v > 0 else 'em queda de ') + p}, aos {numero(c)} pontos."
    aviso = ""
    if d != hoje:
        aviso = f"O fechamento de {hoje:%d/%m} ainda não tinha chegado na fonte. Este é o do pregão anterior." if tem_pregao(hoje) else f"A bolsa não abriu em {hoje:%d/%m}. Este é o último pregão."
    return {"dia": d.isoformat(), "parcial": parcial, "fecha": round(c), "var": v, "max": round(mx), "min": round(mn), "mes": var(mes) if mes else None, "ano": var(ano) if ano else None, "frase": frase, "aviso": aviso}


def resumo(agora):
    import yfinance as yf
    t = yf.Ticker("^BVSP").history(period="2y")[["Open", "High", "Low", "Close"]].dropna()
    return montar([(i.date(), *map(float, x)) for i, x in zip(t.index, t.values)], agora)
