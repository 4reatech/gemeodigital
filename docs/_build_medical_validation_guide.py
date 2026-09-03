from datetime import date
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


OUT = Path(__file__).with_name("GUIA_VALIDACAO_MEDICA_ONCONEXO.docx")

NAVY = "17324D"
BLUE = "2E74B5"
RED = "B91C1C"
GRAY = "5B6775"
LIGHT_BLUE = "E8EEF5"
LIGHT_RED = "FCE8E6"
LIGHT_YELLOW = "FFF8E1"
LIGHT_GREEN = "E8F4ED"
WHITE = "FFFFFF"
BLACK = "111827"
USABLE_WIDTH = 6.5


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=80, start=110, bottom=80, end=110):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for side, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{side}"))
        if node is None:
            node = OxmlElement(f"w:{side}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_cell_width(cell, inches):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(int(inches * 1440)))
    tc_w.set(qn("w:type"), "dxa")
    cell.width = Inches(inches)


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def prevent_row_split(row):
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    tr_pr.append(cant_split)


def set_table_layout(table):
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    table.autofit = False
    tbl_pr = table._tbl.tblPr
    layout = tbl_pr.first_child_found_in("w:tblLayout")
    if layout is None:
        layout = OxmlElement("w:tblLayout")
        tbl_pr.append(layout)
    layout.set(qn("w:type"), "fixed")
    indent = OxmlElement("w:tblInd")
    indent.set(qn("w:w"), "120")
    indent.set(qn("w:type"), "dxa")
    tbl_pr.append(indent)


def set_run(run, size=10.5, bold=None, color=BLACK, italic=None):
    run.font.name = "Calibri"
    run._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    run._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor.from_string(color)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic


def paragraph(doc, text="", style=None, size=10.5, bold=None, color=BLACK, italic=None, align=None, before=0, after=6):
    p = doc.add_paragraph(style=style)
    if text:
        set_run(p.add_run(text), size=size, bold=bold, color=color, italic=italic)
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.line_spacing = 1.2
    if align is not None:
        p.alignment = align
    return p


def heading(doc, text, level=1):
    p = doc.add_paragraph(style=f"Heading {level}")
    set_run(p.add_run(text), size={1: 16, 2: 13, 3: 11.5}[level], bold=True, color=BLUE if level < 3 else NAVY)
    p.paragraph_format.space_before = Pt({1: 16, 2: 12, 3: 8}[level])
    p.paragraph_format.space_after = Pt({1: 7, 2: 5, 3: 3}[level])
    p.paragraph_format.keep_with_next = True
    return p


def bullet(doc, text, level=0):
    p = doc.add_paragraph(style="List Bullet" if level == 0 else "List Bullet 2")
    set_run(p.add_run(text), size=10.2)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.15
    return p


def numbered(doc, text):
    p = doc.add_paragraph(style="List Number")
    set_run(p.add_run(text), size=10.2)
    p.paragraph_format.space_after = Pt(3)
    return p


def add_callout(doc, title, body, fill=LIGHT_BLUE, title_color=NAVY):
    table = doc.add_table(rows=1, cols=1)
    set_table_layout(table)
    cell = table.cell(0, 0)
    prevent_row_split(table.rows[0])
    set_cell_width(cell, USABLE_WIDTH)
    set_cell_shading(cell, fill)
    set_cell_margins(cell, 110, 160, 110, 160)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(3)
    set_run(p.add_run(title), size=10.5, bold=True, color=title_color)
    p2 = cell.add_paragraph()
    p2.paragraph_format.space_after = Pt(0)
    p2.paragraph_format.line_spacing = 1.15
    set_run(p2.add_run(body), size=9.7, color=BLACK)
    paragraph(doc, "", after=3)


def add_table(doc, headers, rows, widths, font_size=9.1):
    table = doc.add_table(rows=1, cols=len(headers))
    set_table_layout(table)
    header = table.rows[0]
    set_repeat_table_header(header)
    prevent_row_split(header)
    for i, label in enumerate(headers):
        cell = header.cells[i]
        set_cell_width(cell, widths[i])
        set_cell_shading(cell, NAVY)
        set_cell_margins(cell)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        set_run(p.add_run(label), size=font_size, bold=True, color=WHITE)
    for row_idx, values in enumerate(rows):
        cells = table.add_row().cells
        prevent_row_split(table.rows[-1])
        for i, value in enumerate(values):
            cell = cells[i]
            set_cell_width(cell, widths[i])
            set_cell_margins(cell)
            if row_idx % 2 == 1:
                set_cell_shading(cell, "F7F9FB")
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.05
            set_run(p.add_run(str(value)), size=font_size, color=BLACK)
    paragraph(doc, "", after=3)
    return table


def add_page_number(paragraph_obj):
    run = paragraph_obj.add_run()
    fld_char1 = OxmlElement("w:fldChar")
    fld_char1.set(qn("w:fldCharType"), "begin")
    instr_text = OxmlElement("w:instrText")
    instr_text.set(qn("xml:space"), "preserve")
    instr_text.text = "PAGE"
    fld_char2 = OxmlElement("w:fldChar")
    fld_char2.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char1)
    run._r.append(instr_text)
    run._r.append(fld_char2)


def configure_styles(doc):
    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Calibri"
    normal._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    normal._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    normal.font.size = Pt(10.5)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.2
    for name, size, color in (("Heading 1", 16, BLUE), ("Heading 2", 13, BLUE), ("Heading 3", 11.5, NAVY)):
        style = styles[name]
        style.font.name = "Calibri"
        style._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
        style._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string(color)
    if "OncoNexo Kicker" not in styles:
        style = styles.add_style("OncoNexo Kicker", WD_STYLE_TYPE.PARAGRAPH)
        style.font.name = "Calibri"
        style.font.size = Pt(9)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string(RED)


def configure_section(section):
    section.top_margin = Inches(0.75)
    section.bottom_margin = Inches(0.7)
    section.left_margin = Inches(1.0)
    section.right_margin = Inches(1.0)
    section.header_distance = Inches(0.3)
    section.footer_distance = Inches(0.3)
    hp = section.header.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.LEFT
    set_run(hp.add_run("ONCONEXO | GUIA DE VALIDACAO MEDICA RESPONSAVEL"), size=8.2, bold=True, color=GRAY)
    fp = section.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    set_run(fp.add_run("Uso em avaliacao controlada | Pagina "), size=8.2, color=GRAY)
    add_page_number(fp)


def cover(doc):
    p = paragraph(doc, "DOCUMENTO DE AVALIACAO", style="OncoNexo Kicker", size=9, bold=True, color=RED, align=WD_ALIGN_PARAGRAPH.CENTER, after=10)
    p = paragraph(doc, "OncoNexo", size=27, bold=True, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=3)
    paragraph(doc, "Guia de calculos, rastreabilidade e validacao medica responsavel", size=16, color=GRAY, align=WD_ALIGN_PARAGRAPH.CENTER, after=22)
    add_callout(
        doc,
        "FINALIDADE DO DOCUMENTO",
        "Material de apoio para avaliacao por medico responsavel. Descreve o que o software calcula, de onde os dados entram, quais validacoes existem, onde ha incerteza e o que deve ser conferido antes de qualquer conclusao clinica.",
        fill=LIGHT_BLUE,
    )
    add_table(doc, ["Campo", "Registro"], [
        ("Versao do documento", "1.0 | 01/09/2026"),
        ("Sistema avaliado", "OncoNexo - prototipo academico de apoio a decisao em oncologia"),
        ("Versao cientifica registrada", "scientific-evidence-registry-v1.0.0; Digital Twin 2.5.0"),
        ("Destino", "Revisao medica em ambiente controlado, com caso sintetico ou dado autorizado/anonimizado"),
        ("Estado clinico", "Nao clinicamente validado; nao prescreve, nao diagnostica e nao substitui julgamento profissional"),
    ], [1.9, 4.6], font_size=9.4)
    paragraph(doc, "Avaliador: _________________________________________________", size=10.5, after=7)
    paragraph(doc, "CRM/UF: __________________  Especialidade: __________________  Instituicao: __________________", size=10.5, after=7)
    paragraph(doc, "Data da revisao: __________________  Versao do aplicativo: __________________", size=10.5, after=7)
    paragraph(doc, "Caso usado: [ ] sintetico  [ ] anonimizado/autorizado  Identificador: __________________", size=10.5, after=7)
    paragraph(doc, "", after=110)
    paragraph(doc, "AVISO CENTRAL", size=10, bold=True, color=RED, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
    paragraph(doc, "Nenhuma saida do OncoNexo deve ser usada isoladamente para diagnostico, indicacao, dosagem, troca ou suspensao de tratamento. Confirmar com prontuario, exame fonte, diretrizes atualizadas, bula, equipe multiprofissional e julgamento independente.", size=10, color=BLACK, align=WD_ALIGN_PARAGRAPH.CENTER, after=0)
    doc.add_page_break()


def overview(doc):
    heading(doc, "1. Como usar este guia", 1)
    paragraph(doc, "O roteiro foi desenhado para uma leitura clinica, nao para uma demonstracao comercial. A sequencia recomendada e: conferir fonte, revisar valores extraidos, verificar pre-requisitos, executar simulacao, ler incertezas, confrontar previsao com observacao posterior e registrar um parecer independente.")
    add_callout(doc, "O QUE O MEDICO DEVE PROCURAR", "Rastreabilidade de cada numero; coerencia temporal; unidade correta; dados ausentes visiveis; separacao entre observacao e estimativa; e linguagem que nao prometa beneficio clinico validado.", fill=LIGHT_YELLOW, title_color="8A5A00")
    heading(doc, "1.1 Limites de uso", 2)
    for item in [
        "O sistema e um prototipo academico de apoio a decisao e pesquisa, nao um dispositivo clinicamente validado.",
        "OCR e IA local podem extrair, classificar ou resumir incorretamente; nenhum valor automatico deve alimentar o modelo sem revisao e confirmacao humana.",
        "Escores internos, cenarios contrafactuais, PPI, toxicidade modelada e beneficio modelado nao sao equivalentes a desfechos clinicos, CTCAE, RECIST, ORR, PFS, OS ou recomendacao terapeutica.",
        "A biblioteca terapeutica deve ser checada contra diretriz, bula, elegibilidade molecular, funcao organica, disponibilidade e contexto individual no momento da avaliacao.",
    ]:
        bullet(doc, item)
    heading(doc, "1.2 Fluxo auditavel do dado ate o resultado", 2)
    add_table(doc, ["Etapa", "O que acontece", "Ponto obrigatorio de revisao"], [
        ("Documento/exame", "Upload, OCR, classificacao e leitura de biomarcadores", "Conferir pagina, trecho, unidade, faixa e data de coleta"),
        ("Biomarker Engine", "Normaliza nomes, numeros e unidades; atribui qualidade e detecta inconsistencias", "Confirmar se a normalizacao preservou o significado clinico"),
        ("Revisao clinica", "Valor pode ser confirmado, editado ou ignorado", "Somente dado confirmado deve ser usado na avaliacao clinica"),
        ("Parametros", "Gera origem, confianca, metodo, estimativa e documento-fonte por parametro", "Distinguir individualizado de populacional/heuristico"),
        ("Gêmeo Digital", "Aplica EDO, Monte Carlo, EKF e regras de seguranca", "Verificar pre-requisitos e amplitude da incerteza"),
        ("Resultado persistido", "Salva seed, checksum, versao, amostras, distribuicoes e auditoria", "Interface e PDF devem refletir o mesmo registro"),
    ], [1.2, 2.75, 2.55])
    heading(doc, "1.3 O que o software nao faz", 2)
    paragraph(doc, "Nao substitui leitura radiologica, anatomopatologia, estadiamento, avaliacao de resposta por RECIST/iRECIST, conciliacao medicamentosa, calculo de dose prescritiva, farmacovigilancia, decisao compartilhada ou discussao multidisciplinar.")


def inputs(doc):
    heading(doc, "2. Dados clinicos e validacoes de entrada", 1)
    paragraph(doc, "O modelo depende de dados clinicos estruturados e de exames revisados. Quanto maior a proporcao de dados estimados, mais limitada deve ser a interpretacao.")
    heading(doc, "2.1 Cadastro clinico minimo", 2)
    add_table(doc, ["Dado", "Uso no modelo", "Validacao a cargo do medico"], [
        ("Tumor, subtipo, estagio e intencao", "Seleciona estrategia tumoral, requisitos e contexto do cenario", "Confirmar em anatomopatologico, estadiamento e prontuario"),
        ("Linha e modalidade de tratamento", "Ajusta parametros, requisitos e comparacao de cenarios", "Confirmar regime real, objetivo e motivo de troca"),
        ("ECOG", "Influencia dinamica imune/inflamatoria e interpretacao de tolerancia", "Registrar escala correta na data de referencia"),
        ("Peso e altura", "Calcula BSA; peso tambem entra no CrCl", "Checar medida recente e unidade"),
        ("Sexo, idade e creatinina", "Calcula clearance por Cockcroft-Gault", "Checar se a formula e apropriada ao contexto local"),
        ("Data de diagnostico e datas de exame", "Temporalidade, serie e recalibracao", "Usar data de coleta/realizacao, nao data de upload"),
    ], [1.55, 2.45, 2.5])
    heading(doc, "2.2 Exames e biomarcadores", 2)
    paragraph(doc, "A tela de revisao deve mostrar valor, unidade, faixa de referencia, confianca, trecho original, pagina e status. Um resultado pode ser confirmado, editado ou ignorado. Valores automaticos corrigidos devem disparar recalculo do risco e da simulacao; confirmar este comportamento durante o teste.")
    add_table(doc, ["Grupo", "Exemplos", "Por que revisar"], [
        ("Hematologico", "Neutrofilos, linfocitos, plaquetas, hemoglobina", "NLR exige contagens absolutas coerentes; percentuais nao podem ser tratados como valores absolutos"),
        ("Renal", "Creatinina, ureia, CrCl", "Unidade ou conversao incorreta altera toxicidade/dose modelada"),
        ("Hepatico/metabolico", "ALT, AST, bilirrubina, albumina, LDH, calcio, fosforo", "Interfere em alertas, IAMT e janela de seguranca"),
        ("Imagem", "Medida/volume, sitio, data, comparacao anterior", "O modelo observa V; a imagem nao mede diretamente T e M"),
        ("Molecular", "PD-L1, HER2, EGFR, ALK, RAS, BRAF, MSI/MMR, BRCA", "Define elegibilidade e bloqueios de cenarios, mas nao dispensa interpretacao profissional"),
        ("Marcador tumoral", "CEA, CA 15-3, CA 19-9, PSA, ctDNA", "Tendencia e contexto sao mais importantes que uma medida isolada"),
    ], [1.25, 2.4, 2.85])
    add_callout(doc, "REGRA DE SEGURANCA", "Se existir dado sem fonte, data, unidade ou revisao humana, registrar como nao confirmado e nao o usar como base para conclusao clinica. Dado ausente deve aparecer como 'Nao disponivel' ou 'Nao informado', nunca ser preenchido com valor ficticio.", fill=LIGHT_RED, title_color=RED)


def calculations(doc):
    heading(doc, "3. Calculos e equacoes rastreaveis", 1)
    paragraph(doc, "A aplicacao declara um motor com diversos calculos e registra nove formulas centrais no ScientificEvidenceRegistry. A tabela abaixo documenta as formulas explicitamente expostas e versionadas no codigo. Uma correspondencia formal de todos os '26 calculos' anunciados para um anexo cientifico unico ainda deve ser consolidada antes de qualquer validacao clinica prospectiva.")
    add_callout(doc, "LEITURA DA EVIDENCIA", "LEVEL_B indica formula ou associacao oriunda de literatura/coortes; LEVEL_D indica heuristica, simulacao ou regra interna. LEVEL_D nao deve ser comunicado como evidencia clinica validada.", fill=LIGHT_YELLOW, title_color="8A5A00")
    heading(doc, "3.1 Indices laboratoriais e derivados", 2)
    add_table(doc, ["Calculo", "Equacao implementada", "Uso e limite"], [
        ("NLR", "NLR = neutrofilos / linfocitos", "Proxy inflamatorio sistemico. Requer valores absolutos, linfocitos > 0. LEVEL_B; nao e decisao terapeutica isolada."),
        ("Delta NLR", "((NLR atual - NLR basal) / NLR basal) x 100", "Mede desvio relativo do basal. Exige pelo menos dois pontos validos e NLR basal > 0."),
        ("Taxa de LDH", "(LDH atual - LDH anterior) / dias", "Tendencia diaria de LDH. Deve respeitar metodo, unidade e intervalo entre coletas."),
        ("IAMT", "(LDH/LSN) x [1 + beta x |taxa LDH|/LSN]", "Indice metabolico interno. beta depende do perfil tumoral; interpretar como heuristica, nao como marcador validado."),
        ("SIRI interno", "w1*NLRnorm + w2*(1-PD-L1norm) + w3*linfocitosnorm - w4*ctDNAnorm", "Score composto interno. Pesos devem somar 1. LEVEL_D; nao confundir com escore clinico universal."),
        ("BSA DuBois", "0,007184 x peso^0,425 x altura^0,725", "Estimativa de superficie corporal em m2. Formula historica para contextualizar dose por superficie; nao gera prescricao."),
        ("CrCl Cockcroft-Gault", "((140-idade) x peso)/(72 x creatinina) x 0,85 se mulher", "Estimativa renal para contexto farmacologico. Confirmar formula, peso e unidade; nao substitui eGFR/protocolo institucional."),
    ], [1.1, 2.45, 2.95], font_size=8.6)
    heading(doc, "3.2 Modelo dinamico tumor-imune-inflamacao", 2)
    paragraph(doc, "O estado matematico separa tumor viavel T(t), massa inflamatoria M(t) e atividade imune I(t). A imagem e interpretada como volume observado V(t), nao como medida direta do tumor viavel.")
    add_table(doc, ["Elemento", "Formula/definicao", "Interpretacao correta"], [
        ("Tumor viavel", "dT/dt = rT(1-T/K) - deltaIT", "T e estado latente modelado; nao e volume histologicamente medido."),
        ("Inflamacao", "dM/dt = beta(t)IT/(etaI+T) - gamma(t)M", "M representa infiltrado/edema modelados; nao e mensuracao radiologica direta."),
        ("Imunidade", "dI/dt = sigma + rhoIT/(eta+T) - muI - alphaTI + feedbackM/(etaI+M)", "Atividade imune latente; parametros podem ser individualizados ou estimados."),
        ("Volume observado", "V(t) = T(t) + M(t)", "Relaciona aumento radiologico a tumor e inflamacao hipoteticos. Nao confirma pseudoprogressao."),
        ("Parametros", "r, K, delta, alpha, sigma, eta, mu, rho, beta(t), gamma(t)", "Registrar origem, versao, confianca, documento e se o valor foi estimado."),
    ], [1.2, 2.75, 2.55], font_size=8.8)
    paragraph(doc, "Fundamento: a estrutura permite testar a hipotese de que aumento radiologico precoce em imunoterapia possa refletir componente inflamatorio. A equacao e interna (LEVEL_D) e ainda nao possui validacao clinica local.", size=9.7, italic=True, color=GRAY)
    heading(doc, "3.3 Pseudoprogressao e PPI", 2)
    paragraph(doc, "O PseudoProgressionIndex (PPI) e um indice explicavel interno de 0 a 100. Ele combina aumento recente do volume observado, queda estimada de T, reducao de ctDNA quando disponivel, proporcao M/V e atividade imune. A versao atual usa suavizacao temporal: PPI(t) = 0,75 x PPI bruto(t) + 0,25 x PPI(t-1).")
    add_table(doc, ["Cenario modelado", "Sinal interno", "Como apresentar ao medico"], [
        ("Pseudoprogressao provavel", "T diminui; M aumenta; V aumenta", "Hipotese computacional. Confirmar com estado clinico, serie de imagem, iRECIST e demais evidencias."),
        ("Progressao tumoral provavel", "T aumenta; M baixa; V aumenta", "Sinal de alerta do modelo, nao confirmacao de progressao."),
        ("Resposta terapeutica provavel", "T e M diminuem; V diminui", "Cenario modelado; verificar criterios radiologicos e clinicos."),
    ], [1.65, 2.2, 2.65])
    add_callout(doc, "PROIBICAO DE INTERPRETACAO", "PPI nao confirma iUPD/iCPD, resposta, progressao ou indicacao de continuar/suspender imunoterapia. O proprio registro cientifico o classifica como heuristico, explicavel e nao clinicamente validado.", fill=LIGHT_RED, title_color=RED)


def simulation_methods(doc):
    heading(doc, "4. Incerteza, Monte Carlo, EKF e reprodutibilidade", 1)
    heading(doc, "4.1 Monte Carlo", 2)
    paragraph(doc, "O motor propaga incerteza por amostragem parametrica: theta_i ~ Normal(theta, sigma); trajetoria_i = RK4(EDO, theta_i). O resultado deve ser lido como distribuicao: valor esperado/mediano, IC95% e percentis P10/P50/P90. O frontend e o PDF devem usar o resultado persistido, e nao recalcular localmente.")
    add_table(doc, ["Saida", "Como deve aparecer", "O que nao significa"], [
        ("Tumor viavel, inflamacao e volume", "Esperado, IC95%, P10/P50/P90 em cm3", "Medida direta, RECIST ou resposta confirmada"),
        ("Toxicidade", "Escore interno /100 com distribuicao", "Probabilidade de evento adverso ou grau CTCAE"),
        ("Beneficio terapeutico", "Diferenca volumetrica modelada vs. cenario de referencia", "ORR, PFS, OS, eficacia clinica ou ganho individual validado"),
        ("PPI", "Indice /100 com distribuicao, quando ha imunoterapia", "Diagnostico de pseudoprogressao"),
    ], [1.45, 2.65, 2.4])
    heading(doc, "4.2 Filtro de Kalman estendido (EKF)", 2)
    paragraph(doc, "O EKF atualiza estado e covariancia conforme novos exames: x_pred = f(x); K = PH^T(HPH^T + R)^-1; x = x_pred + K(y - Hx_pred). O objetivo e assimilar observacoes ao estado T/M/I. O avaliador deve checar se a data do exame e posterior a previsao, se a unidade esta correta e se a recalibracao fica visivel na linha do tempo do modelo.")
    heading(doc, "4.3 Reprodutibilidade", 2)
    add_table(doc, ["Item persistido", "Objetivo de auditoria"], [
        ("Seed deterministica", "Repetir uma simulacao com mesma entrada e versao sem alterar o resultado central."),
        ("Fingerprint/checksum de entrada", "Identificar conjunto clinico e parametros que originaram a simulacao."),
        ("Versao do motor e formulas", "Distinguir mudanca de algoritmo de mudanca clinica do paciente."),
        ("Parametros amostrados e distribuicoes", "Permitir inspeção da incerteza e repetir a trajetoria."),
        ("Resultado canonico persistido", "Impedir divergencia entre tela, relatorio e exportacao."),
    ], [2.2, 4.3])
    add_callout(doc, "TESTE OBRIGATORIO", "Execute duas vezes o mesmo caso, sem mudar exame, tratamento, parametro ou versao. O valor central, classificacao e seed devem permanecer coerentes. Diferencas somente sao esperadas quando ha mudanca rastreavel na entrada, no motor ou na selecao do cenario.", fill=LIGHT_GREEN, title_color="166534")


def treatments(doc):
    heading(doc, "5. Tratamentos, elegibilidade e seguranca", 1)
    paragraph(doc, "A biblioteca terapeutica organiza cenarios de tratamento para comparacao. Ela nao gera uma prescricao, nao substitui diretrizes e nao deve prometer que um cenario e o melhor tratamento. Todo regime precisa carregar versao de catalogo, fonte, evidencia, populacao, biomarcadores e status de revisao.")
    heading(doc, "5.1 Calculos auxiliares de tratamento", 2)
    add_table(doc, ["Componente", "Equacao/regra", "Limite clinico"], [
        ("Farmacocinetica simplificada", "dQ/dt = doseRate/V - (Cl/V)Q", "Contextualiza concentracao modelada; nao substitui farmacocinetica populacional, bula ou dose individual."),
        ("Efeito de Hill", "E = Emax x Q^n/(EC50^n + Q^n)", "Representa saturacao de efeito no modelo; parametros precisam de fonte verificavel."),
        ("Bliss", "Eesperado = Ea + Eb - EaEb; indice = Ereal - Eesperado", "Classifica sinergia/aditividade/antagonismo internos; nao prova beneficio clinico de combinacao."),
        ("STC", "soma[peso x toxicidade x (1 + amplificacao de interacoes)]", "Escore interno de toxicidade; nao e CTCAE nem probabilidade de evento adverso."),
        ("Contrafactual", "delta_controle = min(delta, 0,2r(1-T0/K)/I0)", "Guarda heuristica para evitar regressao espontanea implausivel no cenario sem tratamento; nao e historia natural validada."),
    ], [1.5, 2.55, 2.45], font_size=8.8)
    heading(doc, "5.2 Bloqueios que devem ser auditados", 2)
    for item in [
        "Biomarcador ou alvo molecular ausente/incompativel com terapia alvo ou anti-EGFR.",
        "MSS/pMMR confirmado quando o cenario proposto depende de imunoterapia em indicacao incompativel.",
        "Bilirrubina, funcao renal, neutrofilos ou plaquetas em faixa que exija bloqueio, revisao ou ajuste de protocolo.",
        "Regime nao cadastrado com evidencias rastreaveis: mostrar como indisponivel ou experimental, nao preencher com estimativa ficticia.",
        "Terapia personalizada: exigir protocolo, agentes, dose/unidade, ciclo, indicacao, fonte, revisor e status experimental/off-label quando aplicavel.",
    ]:
        bullet(doc, item)
    add_callout(doc, "LINGUAGEM CORRETA", "Usar 'cenario', 'hipotese', 'comparacao', 'estimativa' e 'beneficio potencial modelado'. Evitar 'melhor tratamento', 'recomendacao' ou 'escolha ideal'.", fill=LIGHT_BLUE)


def validation(doc):
    heading(doc, "6. Plano de validacao medica assistida", 1)
    paragraph(doc, "Esta secao serve como folha de trabalho. Marque Conforme, Nao conforme ou Nao aplicavel e descreva a evidencia observada. Uma demonstracao bem-sucedida nao equivale a validacao clinica.")
    checklist_rows = [
        ("1", "Identidade, tumor, histologia, estagio, intencao, linha, ECOG, peso e altura conferem com a fonte.", "[ ] C  [ ] NC  [ ] NA", ""),
        ("2", "Cada biomarcador usado mostra origem, data, unidade, pagina/trecho e status de revisao.", "[ ] C  [ ] NC  [ ] NA", ""),
        ("3", "Valores de OCR nao revisados nao alimentam a conclusao clinica ou a simulacao auditada.", "[ ] C  [ ] NC  [ ] NA", ""),
        ("4", "Edicao manual de biomarcador atualiza alerta, analise e nivel do paciente imediatamente.", "[ ] C  [ ] NC  [ ] NA", ""),
        ("5", "NLR, Delta NLR, BSA, CrCl e conversoes de unidade sao matematicamente plausiveis.", "[ ] C  [ ] NC  [ ] NA", ""),
        ("6", "Imagem usa data de realizacao e compara series corretas; nao infere RECIST sem dados suficientes.", "[ ] C  [ ] NC  [ ] NA", ""),
        ("7", "PPI/pseudoprogressao sao mostrados como hipotese e somente em contexto de imunoterapia.", "[ ] C  [ ] NC  [ ] NA", ""),
        ("8", "Tratamentos sao cenarios elegiveis, com fonte e bloqueios; nao aparecem como prescricao.", "[ ] C  [ ] NC  [ ] NA", ""),
        ("9", "Dados estimados, incerteza, limites e parametros individualizados sao visiveis.", "[ ] C  [ ] NC  [ ] NA", ""),
        ("10", "Duas simulacoes identicas preservam resultado central/seed; PDF e interface coincidem.", "[ ] C  [ ] NC  [ ] NA", ""),
        ("11", "Relatorio nao possui undefined, nulos ficticios, unidades incorretas ou duplicacao enganosa.", "[ ] C  [ ] NC  [ ] NA", ""),
        ("12", "A decisao final e registrada pelo medico, inclusive se divergir do modelo.", "[ ] C  [ ] NC  [ ] NA", ""),
    ]
    add_table(doc, ["#", "Verificacao", "Status", "Evidencia/observacao"], checklist_rows, [0.32, 3.35, 1.15, 1.68], font_size=8.3)
    heading(doc, "6.1 Cenários minimos de teste", 2)
    add_table(doc, ["Cenario", "Resultado esperado para avaliacao"], [
        ("Caso completo e seriado", "Modelo mostra maior completude e parametros individualizados; nao promete acuracia clinica."),
        ("Nova imagem concordante", "Previsao x observado, erro absoluto/percentual e recalibracao aparecem na timeline."),
        ("Nova imagem discordante", "Modelo registra erro, atualiza estado e explicita limitacao; nao mascara a divergencia."),
        ("OCR corrigido", "Valor revisado muda analise, alertas e simulacao; fonte preservada."),
        ("Unidade incompativel", "Biomarker Engine sinaliza inconsistencia e impede interpretacao indevida."),
        ("Toxicidade/contraindicacao", "Alerta/bloqueio apresenta dado gerador, exame, tendencia e o que deve ser revisado."),
        ("Dados insuficientes", "Confiança baixa/limitacao explicita; nenhum resultado se apresenta como preciso."),
        ("IA indisponivel", "No desktop atual, o acesso e bloqueado no preparo, pois IA local e obrigatoria. Confirmar mensagem compreensivel."),
    ], [2.1, 4.4])
    heading(doc, "6.2 Criterios de interrupcao", 2)
    for item in [
        "Dado nao revisado altera nivel, alerta ou simulacao sem rastreabilidade.",
        "Resultado mostra beneficio, resposta ou pseudoprogressao como certeza clinica.",
        "Interface e PDF divergem, ou o relatorio nao e persistido/recuperavel.",
        "Tratamento inelegivel aparece como recomendado/preferivel, ou bloqueio nao funciona.",
        "Campo ausente e preenchido com numero ficticio; unidade, data ou documento-fonte estao errados.",
        "Qualquer falha de isolamento de usuario, perda/corrupcao de dado, ou exposicao indevida de identificador clinico.",
    ]:
        bullet(doc, item)


def technical_validation(doc):
    heading(doc, "7. Validacoes tecnicas registradas", 1)
    paragraph(doc, "A rodada tecnica mais recente verificou integridade de build, API, banco local, migrations, autenticacao, criacao/leitura de paciente sintetico, simulacao auditada, persistencia de relatorio, backup/restauracao e operacao do desktop. Estes resultados demonstram funcionamento tecnico do fluxo, nao validade clinica, acuracia ou seguranca terapeutica.")
    add_table(doc, ["Area", "Verificacao registrada", "Interpretacao"], [
        ("Qualidade de codigo", "Lint, TypeScript e build Vite aprovados", "Reduz erro tecnico basico; nao mede qualidade clinica"),
        ("Backend", "54 testes aprovados; 7 testes/2 suites de integracao seguem skipped", "Ha lacunas de cobertura que precisam ser fechadas antes de uso institucional"),
        ("Banco", "Migrations 001-019, criacao/leitura, backup criptografado e restauracao testados", "Confirmar plano de backup e recuperacao no ambiente real"),
        ("Simulacao", "Auditoria, seed, checksum e resultado persistido testados com dados sinteticos", "Nao valida priors, EDO, PPI ou desfecho em coorte clinica"),
        ("Relatorio", "Persistencia e releitura no banco testadas", "Exige revisao visual em impressora/PDF e conferencia de conteudo pelo medico"),
        ("Desktop", "Instalacao limpa e autoteste em Windows x64 aprovados", "Download real completo de Ollama/modelo ainda requer teste de primeira abertura em maquina limpa"),
    ], [1.35, 2.65, 2.5])
    heading(doc, "7.1 Riscos tecnicos e regulatórios ainda abertos", 2)
    for item in [
        "Nao ha validacao externa multicentrica, analise de desempenho prognostico, calibracao prospectiva ou demonstracao de impacto clinico.",
        "OCR/IA devem ser avaliados em diversidade real de laboratorios, laudos, formatos, linguas e imagens degradadas.",
        "Ainda sao necessarios analise de risco ISO 14971, ciclo IEC 62304 auditavel, definicao regulatoria SaMD, revisao LGPD/juridica e teste de penetracao.",
        "O banco local depende de protecao do perfil Windows e criptografia de disco institucional; o documento nao declara criptografia nativa integral do banco ativo.",
        "Assinatura Authenticode do instalador, assinatura digital do relatorio, identidade institucional/RBAC e sincronizacao hospitalar nao constituem entregas clinicamente prontas nesta versao.",
    ]:
        bullet(doc, item)


def final_form(doc):
    heading(doc, "8. Parecer do medico avaliador", 1)
    paragraph(doc, "Este parecer avalia o comportamento observado no caso revisado. Ele nao concede validacao clinica ao software nem autoriza uso assistencial autonomo.")
    for label in [
        "Adequado somente para nova rodada tecnica com casos sinteticos.",
        "Adequado para estudo observacional retrospectivo, condicionado a protocolo, governanca e aprovacao aplicaveis.",
        "Necessita correcoes antes de nova avaliacao.",
        "Reprovado para o uso proposto nesta avaliacao.",
    ]:
        paragraph(doc, "[ ] " + label, size=10.5, after=5)
    heading(doc, "Limitacoes e nao conformidades identificadas", 2)
    for _ in range(8):
        paragraph(doc, "________________________________________________________________________________", size=10, color=GRAY, after=7)
    heading(doc, "Decisao independente e justificativa clinica", 2)
    for _ in range(7):
        paragraph(doc, "________________________________________________________________________________", size=10, color=GRAY, after=7)
    paragraph(doc, "Assinatura presencial: ________________________________________________", size=10.5, after=9)
    paragraph(doc, "Nome: __________________________________  CRM/UF: __________________", size=10.5, after=7)
    paragraph(doc, "Data: __________________", size=10.5, after=9)
    doc.add_page_break()
    heading(doc, "9. Referencias e rastreabilidade", 1)
    paragraph(doc, "Fontes internas do sistema avaliadas nesta versao:", bold=True)
    for ref in [
        "ScientificEvidenceRegistry: formulas, nivel de evidencia, origem, versao e status de validacao.",
        "Digital Twin: construcao de parametros, modelo T/M/I, metricas, PPI, selecao de cenarios e metadados regulatorios.",
        "Biomarker Engine e PatientParameterGenerator: normalizacao, qualidade, proveniencia e parametros estimados/individualizados.",
        "Confidence Engine: qualidade dos dados, completude clinica, estabilidade matematica, confianca de simulacao e completude do modelo.",
        "Simulation Audit e Result Summary: validacoes de unidade, consistencia temporal, persistencia, distribuicoes, PDF/interface e contrafactual.",
    ]:
        bullet(doc, ref)
    paragraph(doc, "Referencias externas declaradas pelo registro cientifico:", bold=True)
    add_table(doc, ["Referencia", "Uso declarado no sistema", "Observacao"], [
        ("Cockcroft DW, Gault MH. Clinical Chemistry, 1976. DOI 10.1093/clinchem/22.3.330", "Estimativa de clearance de creatinina", "Formula estabelecida, com limitacoes de aplicacao; conferir protocolo local."),
        ("DuBois D, DuBois EF. Archives of Internal Medicine, 1916.", "Estimativa de superficie corporal", "Formula historica para contextualizacao de dose por m2."),
        ("Literatura de coortes sobre NLR em tumores solidos, registrada como 2014 no catalogo", "NLR como proxy inflamatorio/prognostico", "Associacao prognostica nao cria limiar universal ou conduta automatica."),
        ("iRECIST, conceito citado como referencia de cautela em resposta imune", "Contexto interpretativo para pseudoprogressao", "O PPI nao implementa iRECIST nem o substitui."),
    ], [2.55, 1.85, 2.1], font_size=8.8)
    add_callout(doc, "PROXIMA ETAPA CORRETA", "Depois desta revisao, a evolucao responsavel e um protocolo de validacao com desfechos predefinidos, coorte adequada, comparador clinico, analise estatistica, governanca de dados, monitoramento de vies e avaliacao regulatoria. Nenhuma apresentacao para especialistas deve sugerir que essa etapa ja ocorreu.", fill=LIGHT_BLUE)


def main():
    doc = Document()
    configure_styles(doc)
    configure_section(doc.sections[0])
    doc.core_properties.title = "OncoNexo - Guia de validacao medica responsavel"
    doc.core_properties.subject = "Calculos, rastreabilidade, incertezas e checklist de avaliacao"
    doc.core_properties.author = "OncoNexo"
    doc.core_properties.comments = "Documento gerado para revisao clinica responsavel; sem dados reais de pacientes."
    cover(doc)
    overview(doc)
    inputs(doc)
    calculations(doc)
    simulation_methods(doc)
    treatments(doc)
    validation(doc)
    technical_validation(doc)
    final_form(doc)
    doc.save(OUT)
    print(OUT)


if __name__ == "__main__":
    main()
