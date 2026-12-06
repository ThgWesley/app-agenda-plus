// --- SUBABAS FINANÇAS ---
function switchFinanceTab(tab) {
    const dashboard = document.getElementById('finance-dashboard');
    const report    = document.getElementById('finance-report');
    const btnDash   = document.getElementById('btn-sub-dashboard');
    const btnRep    = document.getElementById('btn-sub-report');

    if(tab === 'dashboard') {
        dashboard.style.display = 'block';
        report.style.display    = 'none';
        btnDash.classList.add('active');
        btnRep.classList.remove('active');
    } else {
        dashboard.style.display = 'none';
        report.style.display    = 'block';
        btnDash.classList.remove('active');
        btnRep.classList.add('active');
        renderReport();
    }
}

// --- CORES DO GRÁFICO ---
const CHART_COLORS = [
    '#6200ea','#00b4d8','#2ed573','#ffa502','#ff4757',
    '#ff6b81','#a29bfe','#fd79a8','#00cec9','#fdcb6e'
];

let chartInstance = null;

// --- RENDERIZAR RELATÓRIO ---
function renderReport() {
    const now = new Date();
    const curY = now.getFullYear();
    const curM = String(now.getMonth() + 1).padStart(2, '0');
    const allClients = Storage.getBookings();
    const clients = allClients.filter(c => c.date && c.date.startsWith(`${curY}-${curM}`));
    const monthNames = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
    const labelEl = document.getElementById('report-month-label');
    if(labelEl) labelEl.innerText = `${monthNames[now.getMonth()]} ${curY}`;
    const settings = Storage.get('settings') || { splitPercentage: 50 };
    const mePercent    = parseFloat(settings.splitPercentage) || 50;
    const storePercent = 100 - mePercent;

    let totalPago = 0, totalPendente = 0, total50resto = 0;

    clients.forEach(c => {
        const val = (parseFloat(c.value) || 0) + (c.adicionais||[]).reduce((s,a)=>s+(parseFloat(a.valor)||0),0);
        if(c.status === 'pago')         totalPago     += val;
        else if(c.status === '50')      total50resto  += val / 2;
        else                            totalPendente += val;
    });

    const totalAReceber = totalPendente + total50resto;
    const totalGeral    = totalPago + totalAReceber;
    const meuLucro      = totalPago * (mePercent / 100);
    const caixaLoja     = totalPago * (storePercent / 100);

    const fmt = v => `R$ ${v.toFixed(2).replace('.', ',')}`;

    // Cards de resumo
    const set = (id, val) => { const el = document.getElementById(id); if(el) el.textContent = val; };
    set('rep-total-pago',    fmt(totalPago));
    set('rep-a-receber',     fmt(totalAReceber));
    set('rep-total-geral',   fmt(totalGeral));
    set('rep-total-clientes', clients.length);

    // Saídas
    const now2 = new Date();
    const saidasKey = `saidas_${now2.getFullYear()}_${String(now2.getMonth()+1).padStart(2,'0')}`;
    renderSaidasList(saidasKey, caixaLoja);
    set('rep-me-pct',        mePercent);
    set('rep-store-pct',     storePercent);
    set('rep-my-cut',        fmt(meuLucro));
    set('rep-store-cut',     fmt(caixaLoja));

    // --- GRÁFICO DE SERVIÇOS ---
    // Agrupa por categoria (extrai só a parte antes de " + Arco")
    const serviceCounts = {};
    clients.forEach(c => {
        let cat = (c.category || 'Sem categoria').split(' + Arco')[0].trim() || 'Sem categoria';
        serviceCounts[cat] = (serviceCounts[cat] || 0) + 1;
    });

    const labels = Object.keys(serviceCounts);
    const data   = Object.values(serviceCounts);
    const colors = labels.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]);

    const canvas = document.getElementById('chart-services');
    if(canvas && labels.length > 0) {
        if(chartInstance) chartInstance.destroy();

        chartInstance = new Chart(canvas, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }]
            },
            options: {
                responsive: true,
                cutout: '65%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: ctx => ` ${ctx.label}: ${ctx.raw} venda${ctx.raw !== 1 ? 's' : ''}`
                        }
                    }
                }
            }
        });

        // Legenda manual
        const legend = document.getElementById('chart-legend');
        if(legend) {
            legend.innerHTML = labels.map((l, i) => `
                <div class="legend-item">
                    <div class="legend-dot" style="background:${colors[i]}"></div>
                    <span>${l} (${data[i]})</span>
                </div>`).join('');
        }
    } else if(canvas) {
        canvas.style.display = 'none';
        const legend = document.getElementById('chart-legend');
        if(legend) legend.innerHTML = '<p style="color:var(--text-sub);font-size:13px;">Nenhum agendamento ainda.</p>';
    }

    // --- LISTA DE CLIENTES ---
    const listEl = document.getElementById('report-clients-list');
    if(!listEl) return;

    if(clients.length === 0) {
        listEl.innerHTML = '<p style="text-align:center;color:var(--text-sub);padding:20px 0;">Nenhum agendamento cadastrado.</p>';
        return;
    }

    const statusLabel = { pago: 'Pago Total', '50': '50% Pago', pendente: 'Pendente' };
    const statusColor = { pago: '#2ed573',    '50': '#ffa502',  pendente: '#ff4757' };

    // Ordena: pagos primeiro, depois 50%, depois pendentes; dentro de cada grupo por data
    const order = { pago: 0, '50': 1, pendente: 2 };
    const sorted = [...clients].sort((a, b) => {
        if(order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
        return new Date(a.date) - new Date(b.date);
    });

    listEl.innerHTML = sorted.map(c => {
        const val = parseFloat(c.value) || 0;
        const valorExibido = c.status === '50' ? val / 2 : val;
        const sufixo = c.status === '50' ? '<br><span style="font-size:10px;color:#aaa;">50% restante</span>' : '';
        return `
        <div class="report-client-row">
            <div class="rcr-left">
                <div class="rcr-name">${c.clientName}</div>
                <div class="rcr-sub">${c.kitName || '—'} · ${c.category || '—'}</div>
                <div class="rcr-sub">💳 ${c.method || 'N/A'}</div>
            </div>
            <div class="rcr-right">
                <div class="rcr-value">${fmt(valorExibido)}${sufixo}</div>
                <div class="rcr-date">${c.date.split('-').reverse().join('/')}</div>
                <span style="display:inline-block;margin-top:4px;background:${statusColor[c.status]}22;color:${statusColor[c.status]};padding:2px 8px;border-radius:20px;font-size:10px;font-weight:600;">
                    ${statusLabel[c.status] || c.status}
                </span>
            </div>
        </div>`;
    }).join('');
}

// --- DADOS DO RELATÓRIO (mês atual) ---
function getReportData() {
    const now = new Date();
    const curY = now.getFullYear();
    const curM = String(now.getMonth() + 1).padStart(2, '0');
    const allClients = Storage.getBookings();
    const clients = allClients.filter(c => c.date && c.date.startsWith(`${curY}-${curM}`));
    const profile  = Storage.get('profile') || { name: 'Agenda Plus', color: '#6200ea' };
    const settings = Storage.get('settings') || { splitPercentage: 50 };
    const mePercent  = parseFloat(settings.splitPercentage) || 50;
    const storePercent = 100 - mePercent;
    const monthNames = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
    const saidasKey = `saidas_${curY}_${curM}`;
    const saidas = Storage.get(saidasKey) || [];
    const totalSaidas = saidas.reduce((s, i) => s + (parseFloat(i.valor) || 0), 0);

    let totalPago = 0, totalPendente = 0, total50resto = 0;
    clients.forEach(c => {
        const val = (parseFloat(c.value) || 0) + (c.adicionais||[]).reduce((s,a)=>s+(parseFloat(a.valor)||0),0);
        if(c.status === 'pago') totalPago += val;
        else if(c.status === '50') total50resto += val / 2;
        else totalPendente += val;
    });
    const totalAReceber = totalPendente + total50resto;
    const totalGeral = totalPago + totalAReceber;
    const meuLucro = totalPago * (mePercent / 100);
    const caixaLoja = totalPago * (storePercent / 100);
    const lojaLiquido = Math.max(0, caixaLoja - totalSaidas);

    const statusLabel = { pago: 'Pago Total', '50': '50% Pago', pendente: 'Pendente' };
    const order = { pago: 0, '50': 1, pendente: 2 };
    const sorted = [...clients].sort((a, b) => {
        if(order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
        return new Date(a.date) - new Date(b.date);
    });

    return {
        monthLabel: `${monthNames[now.getMonth()]} ${curY}`,
        fileSuffix: `${curY}-${curM}`,
        generatedOn: new Date().toLocaleDateString('pt-BR'),
        profile, mePercent, storePercent,
        totalPago, totalAReceber, totalGeral, meuLucro, caixaLoja,
        saidas, totalSaidas, lojaLiquido,
        clients: sorted, statusLabel,
    };
}

// --- GERAR PDF DO RELATÓRIO ---
// Monta o PDF a partir dos dados (não de uma foto da tela), então a tabela
// nunca corta: o autoTable quebra a tabela em várias páginas sozinho.
function buildReportPDF() {
    const { jsPDF } = window.jspdf;
    const d = getReportData();
    const fmt = v => `R$ ${v.toFixed(2).replace('.', ',')}`;
    const hex = (d.profile.color || '#6200ea').replace('#', '');
    const brand = [parseInt(hex.substr(0, 2), 16), parseInt(hex.substr(2, 2), 16), parseInt(hex.substr(4, 2), 16)];
    const totalPagesExp = '{total_pages_count_string}';

    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 14;
    const contentW = pageW - margin * 2;
    let y = 0;

    // Cabeçalho
    doc.setFillColor(...brand);
    doc.rect(0, 0, pageW, 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text(d.profile.name || 'Agenda Plus', margin, 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text(`Relatório de Agendamentos - ${d.monthLabel}`, margin, 20);
    doc.setFontSize(9);
    doc.text(`Gerado em ${d.generatedOn}`, pageW - margin, 12, { align: 'right' });
    doc.text(`${d.clients.length} agendamento(s)`, pageW - margin, 20, { align: 'right' });

    y = 38;

    // Cartões de resumo
    const cardW = (contentW - 8) / 3;
    const cards = [
        { label: 'RECEBIDO', value: fmt(d.totalPago), color: [46, 213, 115] },
        { label: 'A RECEBER', value: fmt(d.totalAReceber), color: [255, 71, 87] },
        { label: 'TOTAL', value: fmt(d.totalGeral), color: brand },
    ];
    cards.forEach((c, i) => {
        const x = margin + i * (cardW + 4);
        doc.setFillColor(245, 245, 245);
        doc.roundedRect(x, y, cardW, 18, 2, 2, 'F');
        doc.setTextColor(...c.color);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text(c.label, x + cardW / 2, y + 6, { align: 'center' });
        doc.setFontSize(13);
        doc.text(c.value, x + cardW / 2, y + 13.5, { align: 'center' });
    });
    y += 24;

    // Divisão de lucros
    doc.setTextColor(40, 40, 40);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Divisão de Lucros (sobre pagos)', margin, y);
    y += 5;
    const splitW = (contentW - 4) / 2;
    const splits = [
        { label: `VOCÊ (${d.mePercent}%)`, value: fmt(d.meuLucro), fill: [237, 231, 253], text: brand },
        { label: `LOJA (${d.storePercent}%)`, value: fmt(d.caixaLoja), fill: [240, 240, 240], text: [90, 90, 90] },
    ];
    splits.forEach((s, i) => {
        const x = margin + i * (splitW + 4);
        doc.setFillColor(...s.fill);
        doc.roundedRect(x, y, splitW, 15, 2, 2, 'F');
        doc.setTextColor(...s.text);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text(s.label, x + splitW / 2, y + 5.5, { align: 'center' });
        doc.setFontSize(12);
        doc.text(s.value, x + splitW / 2, y + 11.5, { align: 'center' });
    });
    y += 21;

    // Saídas (só quando houver)
    if (d.saidas.length > 0) {
        doc.setTextColor(40, 40, 40);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text('Saídas da Empresa', margin, y);
        y += 5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(90, 90, 90);
        doc.text(`Total de saídas: ${fmt(d.totalSaidas)}`, margin, y);
        doc.text(`Loja líquido: ${fmt(d.lojaLiquido)}`, pageW - margin, y, { align: 'right' });
        y += 8;
    }

    // Tabela de agendamentos
    doc.setTextColor(40, 40, 40);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Agendamentos', margin, y);
    const head = [['Data', 'Cliente', 'Tema', 'Categoria', 'Valor', 'Status', 'Pgto']];
    const body = d.clients.map(c => {
        const val = parseFloat(c.value) || 0;
        const valorExibido = c.status === '50' ? val / 2 : val;
        return [
            c.date.split('-').reverse().join('/'),
            c.clientName || '-',
            c.kitName || '-',
            c.category || '-',
            fmt(valorExibido) + (c.status === '50' ? ' (rest.)' : ''),
            d.statusLabel[c.status] || c.status || '-',
            c.method || '-',
        ];
    });
    doc.autoTable({
        startY: y + 3,
        head, body,
        margin: { left: margin, right: margin },
        styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2 },
        headStyles: { fillColor: brand, textColor: [255, 255, 255], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 248, 248] },
        columnStyles: {
            0: { cellWidth: 24 },
            4: { halign: 'right', textColor: [30, 160, 80], fontStyle: 'bold' },
            5: { halign: 'center' },
        },
        didDrawPage: (data) => {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(150, 150, 150);
            doc.text('Agenda Plus - Relatório de Agendamentos', margin, pageH - 8);
            doc.text(`Página ${data.pageNumber} de ${totalPagesExp}`, pageW - margin, pageH - 8, { align: 'right' });
        },
    });
    doc.putTotalPages(totalPagesExp);

    return { doc, fileName: `Relatorio_${(d.profile.name || 'Agenda_Plus').replace(/\s/g, '_')}_${d.fileSuffix}.pdf` };
}

// --- BAIXAR PDF ---
function downloadReportPDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        alert('Não consegui carregar o gerador de PDF. Toque em "Atualizar App" no Perfil e tente de novo.');
        return;
    }
    const { doc, fileName } = buildReportPDF();
    doc.save(fileName);
}

// --- COMPARTILHAR PDF ---
async function shareReportPDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        alert('Não consegui carregar o gerador de PDF. Toque em "Atualizar App" no Perfil e tente de novo.');
        return;
    }
    const { doc, fileName } = buildReportPDF();
    const blob = doc.output('blob');
    const file = new File([blob], fileName, { type: 'application/pdf' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({ files: [file], title: 'Relatório Agenda Plus', text: 'Relatório de agendamentos' });
        } catch (e) {
            if (e.name !== 'AbortError') downloadReportPDF();
        }
    } else {
        downloadReportPDF();
    }
}

// --- INICIALIZAÇÃO DOS BOTÕES ---
window.addEventListener('load', () => {
    const btnDownload = document.getElementById('btn-download-report');
    const btnShare    = document.getElementById('btn-share-report');
    if(btnDownload) btnDownload.addEventListener('click', downloadReportPDF);
    if(btnShare)    btnShare.addEventListener('click', shareReportPDF);
});

// --- SAÍDAS ---
function getSaidasKey() {
    const n = new Date();
    return `saidas_${n.getFullYear()}_${String(n.getMonth()+1).padStart(2,'0')}`;
}

function renderSaidasList(key, caixaLoja) {
    if(!key) key = getSaidasKey();
    const saidas = Storage.get(key) || [];
    const list = document.getElementById('saidas-list');
    const totalEl = document.getElementById('rep-total-saidas');
    const lojaLiqEl = document.getElementById('rep-loja-liquido');
    if(!list) return;

    const total = saidas.reduce((s, i) => s + (parseFloat(i.valor)||0), 0);

    if(saidas.length === 0) {
        list.innerHTML = '<p style="font-size:12px;color:var(--text-sub);text-align:center;margin:8px 0;">Nenhuma saída registrada.</p>';
    } else {
        list.innerHTML = saidas.map((s, i) => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border);font-size:13px;">
                <span>📤 ${s.descricao}</span>
                <span style="font-weight:600;color:var(--red);">-R$ ${parseFloat(s.valor).toFixed(2).replace('.',',')}</span>
                <button onclick="deleteSaida(${i})" style="background:none;border:none;color:var(--red);font-size:16px;cursor:pointer;padding:0 4px;">×</button>
            </div>
        `).join('');
    }

    const fmt = v => `R$ ${v.toFixed(2).replace('.', ',')}`;
    if(totalEl) totalEl.innerText = fmt(total);
    // Loja líquido = parte da loja - saídas
    const lojaLiq = (caixaLoja || 0) - total;
    if(lojaLiqEl) {
        lojaLiqEl.innerText = fmt(Math.max(0, lojaLiq));
        lojaLiqEl.style.color = lojaLiq < 0 ? 'var(--red)' : 'var(--green)';
    }
}

function showAddSaidaForm() {
    const f = document.getElementById('saida-inline-form');
    if(f) { f.style.display = 'block'; document.getElementById('saida-descricao').focus(); }
}

function saveSaida() {
    const desc = (document.getElementById('saida-descricao').value || '').trim();
    const valor = parseFloat(document.getElementById('saida-valor').value) || 0;
    if(!desc) { alert('Informe a descrição da saída.'); return; }
    if(valor <= 0) { alert('Informe um valor válido.'); return; }
    const key = getSaidasKey();
    const saidas = Storage.get(key) || [];
    saidas.push({ descricao: desc, valor });
    Storage.set(key, saidas);
    document.getElementById('saida-descricao').value = '';
    document.getElementById('saida-valor').value = '';
    document.getElementById('saida-inline-form').style.display = 'none';
    // Recalcular loja para passar ao render
    const settings = Storage.get('settings') || { splitPercentage: 50 };
    const storePercent = 100 - (parseFloat(settings.splitPercentage) || 50);
    const clients = Storage.getBookings();
    const now = new Date();
    const curY = now.getFullYear();
    const curM = String(now.getMonth()+1).padStart(2,'0');
    const filtered = clients.filter(c => c.date && c.date.startsWith(`${curY}-${curM}`));
    let totalPago = 0;
    filtered.forEach(c => {
        const v = (parseFloat(c.value)||0) + (c.adicionais||[]).reduce((s,a)=>s+(parseFloat(a.valor)||0),0);
        if(c.status === 'pago') totalPago += v;
    });
    const caixaLoja = totalPago * (storePercent / 100);
    renderSaidasList(key, caixaLoja);
}

function deleteSaida(idx) {
    const key = getSaidasKey();
    const saidas = Storage.get(key) || [];
    saidas.splice(idx, 1);
    Storage.set(key, saidas);
    const settings = Storage.get('settings') || { splitPercentage: 50 };
    const storePercent = 100 - (parseFloat(settings.splitPercentage) || 50);
    const clients = Storage.getBookings();
    const now = new Date();
    const curY = now.getFullYear();
    const curM = String(now.getMonth()+1).padStart(2,'0');
    const filtered = clients.filter(c => c.date && c.date.startsWith(`${curY}-${curM}`));
    let totalPago = 0;
    filtered.forEach(c => {
        const v = (parseFloat(c.value)||0) + (c.adicionais||[]).reduce((s,a)=>s+(parseFloat(a.valor)||0),0);
        if(c.status === 'pago') totalPago += v;
    });
    const caixaLoja = totalPago * (storePercent / 100);
    renderSaidasList(key, caixaLoja);
}
