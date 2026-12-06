let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();
let selectedDate = null;

const today = new Date();
const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
selectedDate = todayStr;

// Marca o dia selecionado no calendário (o grid é refeito do zero a cada
// renderCalendar, então o destaque precisa ser reaplicado).
function markActiveDay(dateStr) {
    if (!dateStr) return;
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3 || parts[0] !== currentYear || parts[1] !== currentMonth + 1) return;
    const grid = document.getElementById('calendar-days');
    if (!grid) return;
    grid.querySelectorAll('.cal-day:not(.empty)').forEach(el => {
        if (parseInt(el.innerText, 10) === parts[2]) el.classList.add('active');
    });
}

function renderCalendar() {
    const grid = document.getElementById('calendar-days');
    const title = document.getElementById('month-year');
    grid.innerHTML = '';
    
    const months = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
    title.innerText = `${months[currentMonth]} ${currentYear}`;

    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    
    const clients = Storage.getBookings();
    // Cria um Set apenas com as datas que possuem eventos para busca rápida
    const eventsSet = new Set(clients.map(c => c.date));

    // Dias vazios do início (Neumorphism style precisa de divs vazias)
    for (let i = 0; i < firstDayIndex; i++) {
        const emptyDiv = document.createElement('div');
        emptyDiv.classList.add('cal-day', 'empty');
        grid.appendChild(emptyDiv);
    }

    // Preenche os dias
    for (let i = 1; i <= daysInMonth; i++) {
        const dayDiv = document.createElement('div');
        dayDiv.classList.add('cal-day');
        dayDiv.innerText = i;
        
        const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
        
        // Tem evento?
        if (eventsSet.has(dateStr)) {
            dayDiv.classList.add('has-event');
        }

        // É hoje?
        if (dateStr === todayStr) {
            dayDiv.classList.add('today');
        }

        dayDiv.onclick = () => {
            // Remove ativo anterior
            const currentActive = grid.querySelector('.cal-day.active');
            if(currentActive) currentActive.classList.remove('active');

            // Adiciona ativo novo
            dayDiv.classList.add('active');
            selectedDate = dateStr;
            loadDailyEvents(dateStr);
            
            // Preenche automaticamente a data no formulário do modal para facilitar
            document.getElementById('event-date').value = dateStr;
        };

        grid.appendChild(dayDiv);
    }
}

document.getElementById('prev-month').onclick = () => { currentMonth--; if (currentMonth < 0) { currentMonth = 11; currentYear--; } renderCalendar(); };
document.getElementById('next-month').onclick = () => { currentMonth++; if (currentMonth > 11) { currentMonth = 0; currentYear++; } renderCalendar(); };

function loadDailyEvents(dateStr) {
    const list = document.getElementById('events-list');
    const clients = Storage.getBookings().filter(c => c.date === dateStr);

    if (clients.length === 0) {
        list.innerHTML = `<div class="empty-state">Nenhum evento agendado para ${dateStr.split('-').reverse().join('/')}.</div>`;
        return;
    }

    const statusColors = { pendente: 'var(--red)', '50': 'var(--orange)', pago: 'var(--green)', credito: '#0088ff' };

    // Telefone do agendamento: vem no próprio agendamento (antigos) ou do
    // cadastro do cliente (novos, que guardam só o clientId). Os agendamentos
    // antigos não têm clientId, então procura também pelo nome do cliente.
    const normName = (s) => (s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const bookingPhone = (c) => {
        if (c.phone) return c.phone;
        const people = Storage.getClients();
        if (c.clientId) {
            const person = people.find(p => p.id === c.clientId);
            if (person && person.phone) return person.phone;
        }
        if (c.clientName) {
            const key = normName(c.clientName);
            const person = people.find(p => normName(p.name) === key);
            if (person && person.phone) return person.phone;
        }
        return null;
    };
    const waSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>';

    list.innerHTML = clients.map(c => {
        const waUrl = (typeof whatsappUrl === 'function') ? whatsappUrl(bookingPhone(c)) : null;
        const waBtn = waUrl ? `<a class="btn-wa-circle" href="${waUrl}" target="_blank" rel="noopener" title="Conversar com ${c.clientName} no WhatsApp">${waSvg}</a>` : '';
        return `
        <div class="client-card" style="margin-top:10px; padding: 12px; box-shadow: none; border: 1px solid var(--border);">
            <div class="client-photo" style="width:40px; height:40px; font-size:18px;">
                ${c.photo ? `<img src="${c.photo}">` : '🎈'}
            </div>
            <div class="client-info" style="flex:1;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
                    <h3 style="font-size:14px; margin:0;">${c.clientName}</h3>
                    <button class="btn-card-actions" onclick="openClientActions(${c.id}, '${(c.clientName||'').replace(/'/g,"\\'")}')">⋯</button>
                </div>
                <p style="font-size:11px; color: var(--primary); font-weight:500; margin:2px 0;">${c.kitName} (${c.category})</p>
                <div style="display:flex; align-items:center; justify-content:space-between; margin-top:4px;">
                    <p class="price-tag" style="font-size:12px; margin:0;">R$ ${(parseFloat(c.value)||0).toFixed(2).replace('.',',')}</p>
                    <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
                        ${waBtn}
                        <button onclick="openStatusModal(${c.id}, '${(c.clientName||'').replace(/'/g,"\\'")}')"
                            style="width:22px; height:22px; border-radius:50%; border:2px solid white; box-shadow:0 2px 6px rgba(0,0,0,0.25); background:${statusColors[c.status]||'var(--red)'}; cursor:pointer; padding:0; flex-shrink:0;">
                        </button>
                    </div>
                </div>
            </div>
        </div>`;
    }).join('');
}
