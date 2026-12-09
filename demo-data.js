/* ===== Elevastor — dados fictícios de demonstração =====
   Gera clientes, elevadores, chamados, visitas e contratos com datas relativas ao dia atual,
   para a agenda, os gráficos e os vencimentos sempre parecerem atuais.
   Usado pelo dashboard.js: na primeira vez que uma conta vazia é aberta e pelo botão
   "Carregar dados de exemplo" em Configurações. Todos os nomes, telefones e endereços são fictícios. */
(function () {
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => new Date(s + "T00:00:00");
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const at = (dayIso, hhmm) => { const [h, m] = hhmm.split(":").map(Number); const d = parse(dayIso); d.setHours(h, m, 0, 0); return d.toISOString(); };

  const CLIENTES = [
    { id: "C01", nome: "Condomínio Residencial Bela Vista", sindico: "Lopes Administração Condominial", tel: "(11) 3245-8810", end: "Rua Haddock Lobo, 1120 — Cerqueira César, São Paulo", plano: "Completo" },
    { id: "C02", nome: "Edifício Comercial Paulista Center", sindico: "Marina Ferraz (síndica)", tel: "(11) 3289-4402", end: "Av. Paulista, 2073 — Bela Vista, São Paulo", plano: "Completo 24h" },
    { id: "C03", nome: "Condomínio Jardim das Acácias", sindico: "Habitar Gestão de Condomínios", tel: "(11) 4521-7733", end: "Rua das Acácias, 245 — Vila Mariana, São Paulo", plano: "Conservação" },
    { id: "C04", nome: "Hospital Santa Clara", sindico: "Eng. Roberto Sato (manutenção)", tel: "(11) 2876-1500", end: "Av. Santo Amaro, 4410 — Brooklin, São Paulo", plano: "Completo 24h" },
    { id: "C05", nome: "Residencial Parque dos Ipês", sindico: "Carlos Mendonça (síndico)", tel: "(11) 98812-4470", end: "Rua Pio XI, 880 — Alto da Lapa, São Paulo", plano: "Completo" },
    { id: "C06", nome: "Shopping Vila Nova", sindico: "Administração do Shopping", tel: "(11) 3021-9000", end: "Av. Brigadeiro Faria Lima, 1500 — Pinheiros, São Paulo", plano: "Completo 24h" },
    { id: "C07", nome: "Edifício Solar do Campo Belo", sindico: "Predial Prime Administradora", tel: "(11) 5093-2288", end: "Rua Vieira de Morais, 1312 — Campo Belo, São Paulo", plano: "Conservação" },
    { id: "C08", nome: "Hotel Vertice Moema", sindico: "Juliana Rocha (gerente predial)", tel: "(11) 5052-6600", end: "Al. dos Maracatins, 520 — Moema, São Paulo", plano: "Completo" },
  ];

  const ELEVADORES = [
    ["C01", "Torre A — Social", "Atlas Schindler 3300", 14], ["C01", "Torre A — Serviço", "Atlas Schindler 3300", 14],
    ["C01", "Torre B — Social", "Atlas Schindler 3300", 14], ["C02", "Bloco único — Elevador 1", "Otis Gen2 Comfort", 22],
    ["C02", "Bloco único — Elevador 2", "Otis Gen2 Comfort", 22], ["C02", "Garagem — Monta-carga", "Thyssenkrupp Synergy", 4],
    ["C03", "Social", "Atlas Schindler 5500", 9], ["C04", "Ala Norte — Maca", "Thyssenkrupp Evolution", 12],
    ["C04", "Ala Norte — Visitantes", "Otis Gen2 Life", 12], ["C04", "Ala Sul — Maca", "Thyssenkrupp Evolution", 12],
    ["C05", "Torre 1 — Social", "Atlas Schindler 3300", 17], ["C05", "Torre 2 — Social", "Atlas Schindler 3300", 17],
    ["C06", "Panorâmico — Praça central", "Kone MonoSpace 700", 4], ["C06", "Estacionamento G1–G3", "Kone MonoSpace 500", 6],
    ["C07", "Social", "Otis Gen2 Comfort", 11], ["C08", "Hóspedes 1", "Kone MonoSpace 700", 15],
    ["C08", "Hóspedes 2", "Kone MonoSpace 700", 15], ["C08", "Serviço / Rouparia", "Atlas Schindler 3300", 15],
  ].map(([cliente, local, modelo, paradas], i) => ({ id: "EL-" + String(i + 1).padStart(3, "0"), cliente, local, modelo, paradas: String(paradas) }));

  const TECNICOS = ["Rafael Souza", "Diego Martins", "Aline Pereira", "Bruno Oliveira", "Camila Duarte"];

  window.ElevDemo = {
    build(today) {
      const elCli = (id) => ELEVADORES.find((e) => e.id === id).cliente;

      // ---------- Chamados (todas as prioridades, abertos e resolvidos, painel e QR Code) ----------
      // [elevador, ocorrência, prioridade, dias atrás, hora, resolvido após (horas) ou null, técnico, origem, solicitante, obs]
      const CH = [
        ["EL-008", "Pessoa presa na cabine", "Urgente", 0, "07:42", null, "Rafael Souza", "QR Code", "Enf. Patrícia Gomes", "Paciente e acompanhante presos entre o 6º e o 7º andar."],
        ["EL-004", "Elevador parado", "Urgente", 0, "09:15", null, "A definir", "QR Code", "Recepção — Paulista Center", "Elevador 1 parado no térreo com porta aberta."],
        ["EL-013", "Porta não fecha", "Alta", 0, "10:30", null, "Diego Martins", "Painel", "", "Porta do panorâmico reabrindo sozinha no 2º piso."],
        ["EL-016", "Barulho anormal", "Alta", 1, "18:05", null, "Aline Pereira", "QR Code", "Juliana Rocha", "Ruído metálico ao passar pelo 10º andar."],
        ["EL-011", "Desnivelamento", "Média", 1, "14:20", null, "Bruno Oliveira", "QR Code", "Carlos Mendonça", "Degrau de cerca de 3 cm no 5º andar."],
        ["EL-007", "Botoeira com defeito", "Média", 2, "11:10", null, "A definir", "QR Code", "Zelador Antônio", "Botão do 4º andar não acende."],
        ["EL-003", "Luz de cabine queimada", "Baixa", 2, "08:50", null, "A definir", "Painel", "", "Duas lâmpadas apagadas no teto da cabine."],
        ["EL-018", "Vibração excessiva", "Alta", 3, "16:40", null, "Camila Duarte", "Painel", "", "Vibração forte na partida, relatada pela governança."],
        ["EL-014", "Parada intermitente", "Média", 3, "12:05", null, "Diego Martins", "QR Code", "Segurança G2", "Para entre G1 e G2 algumas vezes ao dia."],
        ["EL-015", "Barulho anormal", "Baixa", 4, "09:30", null, "A definir", "QR Code", "Morador apto 82", "Rangido leve na porta de pavimento."],
        ["EL-009", "Elevador parado", "Urgente", 4, "06:55", 3, "Rafael Souza", "QR Code", "Portaria Ala Norte", "Falha no inversor de frequência. Componente substituído."],
        ["EL-001", "Porta não fecha", "Alta", 5, "19:20", 16, "Aline Pereira", "QR Code", "Porteiro Marcos", "Sensor de porta desalinhado. Ajustado e testado."],
        ["EL-005", "Falta de energia", "Urgente", 6, "13:45", 2, "Bruno Oliveira", "Painel", "", "Queda de energia no prédio. Resgate feito e equipamento religado."],
        ["EL-012", "Botoeira com defeito", "Baixa", 7, "10:00", 48, "Camila Duarte", "Painel", "", "Botoeira de cabine trocada."],
        ["EL-010", "Desnivelamento", "Média", 8, "15:30", 20, "Rafael Souza", "QR Code", "Eng. Roberto Sato", "Encoder recalibrado."],
        ["EL-006", "Parada intermitente", "Alta", 10, "08:10", 26, "Diego Martins", "Painel", "", "Contator com desgaste substituído."],
        ["EL-017", "Luz de cabine queimada", "Baixa", 11, "17:00", 30, "Aline Pereira", "QR Code", "Recepção Hotel", "Iluminação de LED trocada."],
        ["EL-002", "Barulho anormal", "Média", 13, "11:25", 22, "Bruno Oliveira", "QR Code", "Zeladora Rita", "Lubrificação das guias realizada."],
        ["EL-013", "Pessoa presa na cabine", "Urgente", 15, "20:10", 1, "Camila Duarte", "QR Code", "Segurança do shopping", "Resgate em 35 minutos. Falha no operador de porta."],
        ["EL-007", "Manutenção preventiva", "Baixa", 18, "09:00", 4, "Rafael Souza", "Painel", "", "Preventiva mensal antecipada a pedido do síndico."],
        ["EL-004", "Vibração excessiva", "Média", 21, "14:00", 28, "Diego Martins", "Painel", "", "Coxins da máquina substituídos."],
        ["EL-016", "Botoeira com defeito", "Baixa", 25, "16:15", 40, "Aline Pereira", "QR Code", "Juliana Rocha", "Botão de chamada do 3º andar trocado."],
      ];
      const chamados = CH.map(([el, oc, pr, ago, hh, res, tec, origem, sol, obs], i) => {
        const criado = at(addDays(today, -ago), hh);
        const c = { id: 1001 + (CH.length - 1 - i), ocorrencia: oc, cliente: elCli(el), elevador: el, prioridade: pr, status: res == null ? "Aberto" : "Resolvido", criado, tecnico: tec, origem, solicitante: sol, obs };
        if (res != null) c.resolvido = new Date(new Date(criado).getTime() + res * 3600e3).toISOString();
        return c;
      }).sort((a, b) => b.id - a.id); // mais recentes primeiro

      // ---------- Visitas (semana passada, atual e próxima + restante do mês) ----------
      const wd = (parse(today).getDay() + 6) % 7, monday = addDays(today, -wd), now = new Date(), nowHM = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      // [dia relativo à segunda-feira desta semana, hora, tipo, elevador, técnico, obs]
      const VS = [
        [-7, "08:00", "Preventiva", "EL-001", 0, "Rotina mensal"], [-7, "10:30", "Preventiva", "EL-002", 0, ""], [-6, "09:00", "Corretiva", "EL-010", 0, "Recalibrar encoder"],
        [-5, "08:30", "Preventiva", "EL-008", 1, "Ala Norte"], [-5, "14:00", "Preventiva", "EL-009", 1, ""], [-4, "13:00", "Emergencial", "EL-005", 3, "Pós-queda de energia"],
        [-3, "08:00", "Preventiva", "EL-013", 2, "Antes da abertura do shopping"], [-2, "09:00", "Preventiva", "EL-016", 4, ""],
        [0, "08:00", "Preventiva", "EL-003", 0, "Rotina mensal"], [0, "10:00", "Preventiva", "EL-004", 1, ""], [0, "14:30", "Corretiva", "EL-006", 2, "Verificar contator"],
        [1, "08:30", "Preventiva", "EL-011", 3, ""], [1, "11:00", "Preventiva", "EL-012", 3, ""], [1, "15:00", "Corretiva", "EL-018", 4, "Vibração na partida"],
        [2, "07:30", "Emergencial", "EL-008", 0, "Pessoa presa — retorno técnico"], [2, "09:30", "Preventiva", "EL-007", 1, ""], [2, "13:30", "Preventiva", "EL-015", 2, "Chave com o zelador"],
        [3, "08:00", "Preventiva", "EL-014", 1, "Estacionamento"], [3, "10:30", "Corretiva", "EL-016", 2, "Ruído no 10º andar"], [3, "16:00", "Preventiva", "EL-017", 4, ""],
        [4, "08:00", "Preventiva", "EL-010", 0, "Ala Sul"], [4, "11:00", "Corretiva", "EL-011", 3, "Desnivelamento 5º andar"], [4, "14:00", "Preventiva", "EL-001", 1, ""],
        [5, "08:00", "Preventiva", "EL-013", 2, "Sábado — antes das 10h"], [5, "10:00", "Corretiva", "EL-007", 4, "Botoeira 4º andar"],
        [7, "08:00", "Preventiva", "EL-002", 0, ""], [7, "10:30", "Preventiva", "EL-005", 1, ""], [8, "09:00", "Preventiva", "EL-009", 2, ""],
        [9, "08:30", "Corretiva", "EL-014", 1, "Parada intermitente"], [10, "13:00", "Preventiva", "EL-018", 4, ""], [11, "09:00", "Preventiva", "EL-006", 3, ""],
        [14, "08:00", "Preventiva", "EL-008", 0, ""], [15, "10:00", "Preventiva", "EL-012", 3, ""], [16, "14:00", "Preventiva", "EL-016", 4, ""],
      ];
      const visitas = VS.map(([dd, hora, tipo, el, t, obs], i) => {
        const data = addDays(monday, dd), past = data < today || (data === today && hora < nowHM);
        return { id: "V" + (1000 + i).toString(36), status: past ? "Realizada" : "Prevista", data, hora, tipo, elevador: el, cliente: elCli(el), tecnico: TECNICOS[t], obs };
      });

      // ---------- Contratos (pagos, a vencer e atrasados) ----------
      const y = today.slice(0, 4);
      // [cliente, mensalidade, vencimento relativo a hoje, pago?]
      const CT = [["C01", 1850, 12, false], ["C02", 3200, -6, false], ["C03", 690, 20, false], ["C04", 5400, 3, false],
        ["C05", 1480, -2, true], ["C06", 4750, 25, false], ["C07", 720, -15, false], ["C08", 2380, -4, true]];
      const contratos = CT.map(([cliente, valor, rel, pago], i) => {
        const c = { id: `CT-${y}-${String(i + 1).padStart(3, "0")}`, cliente, valor, venc: addDays(today, rel), pag: pago ? "Pago" : "Pendente" };
        if (pago) c.pagoEm = addDays(today, rel - 2);
        return c;
      });

      return { clientes: CLIENTES.map((c) => ({ ...c })), elevadores: ELEVADORES.map((e) => ({ ...e })), chamados, visitas, contratos, elevSeq: ELEVADORES.length };
    },
  };
})();
