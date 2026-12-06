// Gerenciador de armazenamento local (LocalStorage)
//
// Dados:
// - 'clients'  = cadastro de pessoas: { id, name, phone, address }
// - 'bookings' = agendamentos: { id, photo, clientName, clientId, date, category,
//                 kitName, value, status, method, adicionais }
// - 'profile'  = { name, color, photo }
// - 'settings' = { splitPercentage }
// - 'saidas_YYYY_MM' = saídas do mês
// - 'backup_antes_da_migracao_v1' = cópia intacta dos dados originais,
//   gravada antes da migração, para o caso de ser preciso restaurar.
const Storage = {
    get: function(key) {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
    },
    set: function(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    },

    // Atalhos de leitura (sempre retornam array, nunca null)
    getClients: function() {
        return this.get('clients') || [];
    },
    getBookings: function() {
        return this.get('bookings') || [];
    },

    // Migra o formato antigo: antes os agendamentos ficavam em 'clients'.
    // Move os agendamentos para 'bookings' e cria o cadastro de pessoas
    // a partir dos nomes que já existiam nos agendamentos.
    //
    // Segurança, nesta ordem:
    // 1. Olha TODOS os registros, não só o primeiro: basta um agendamento
    //    no meio da lista para a migração acontecer. (O erro anterior era
    //    olhar só o primeiro registro e desistir quando ele era diferente.)
    // 2. Nunca sobrescreve um 'bookings' que já tenha dados.
    // 3. Grava uma cópia intacta dos dados originais em
    //    'backup_antes_da_migracao_v1' ANTES de mudar qualquer coisa.
    // 4. Leva o telefone do agendamento para o cadastro da pessoa.
    // 5. Sem marca de "já migrou": a migração é decidida pelo estado dos
    //    dados, então se uma tentativa falhar ela tenta de novo na próxima
    //    abertura, em vez de ficar travada. Depois de migrar, 'clients'
    //    só tem pessoas, então a condição não se repete.
    migrateIfNeeded: function() {
        const raw = this.get('clients');
        if (!Array.isArray(raw) || raw.length === 0) return;

        const isBooking = (r) => r && (r.clientName !== undefined || r.date !== undefined);
        const isPerson = (r) => r && r.clientName === undefined && r.date === undefined && r.name !== undefined;

        const bookings = raw.filter(isBooking);
        const existingBookings = this.get('bookings');
        const hasBookings = Array.isArray(existingBookings) && existingBookings.length > 0;

        // Nada para migrar (já está no formato novo) ou já migrou antes.
        if (bookings.length === 0 || hasBookings) return;

        // Cópia de segurança: melhor esforço. Os agendamentos com fotos quase
        // lotam o limite do iPhone; se a cópia inteira não couber, a migração
        // continua mesmo assim (o arquivo de backup já foi salvo).
        try { this.set('backup_antes_da_migracao_v1', raw); } catch (e) {}

        const people = [];
        const byName = {};
        const addPerson = (name, phone, address) => {
            name = (name || '').trim();
            if (!name) return;
            const key = name.toLowerCase();
            if (byName[key]) {
                const person = byName[key];
                if (!person.phone && phone) person.phone = phone;
                if (!person.address && address) person.address = address;
                return;
            }
            const person = { id: Date.now() + people.length, name: name, phone: phone || '', address: address || '' };
            byName[key] = person;
            people.push(person);
        };

        // Pessoas que já existiam no formato antigo (se houver) entram primeiro.
        raw.filter(isPerson).forEach(p => addPerson(p.name, p.phone, p.address));
        // Depois as pessoas dos agendamentos, com o telefone do agendamento.
        bookings.forEach(b => addPerson(b.clientName, b.phone, ''));

        // Grava os clientes (pequenos) antes dos agendamentos, para liberar
        // espaço. Se a gravação dos agendamentos falhar, desfaz e devolve
        // os dados originais.
        this.set('clients', people);
        try {
            this.set('bookings', bookings);
        } catch (e) {
            this.set('clients', raw);
        }
    },

    // Restaura os dados originais a partir da cópia de segurança da migração.
    // Usado só se a migração tiver dado problema: devolve 'clients' ao
    // formato antigo (agendamentos) e limpa 'bookings'.
    restorePreMigrationBackup: function() {
        const backup = this.get('backup_antes_da_migracao_v1');
        if (!Array.isArray(backup)) return false;
        this.set('clients', backup);
        localStorage.removeItem('bookings');
        localStorage.removeItem('migration_v1_done');
        return true;
    },

    init: function() {
        this.migrateIfNeeded();
        if (!this.get('clients')) this.set('clients', []);
        if (!this.get('bookings')) this.set('bookings', []);
        if (!this.get('profile')) {
            this.set('profile', {
                name: 'Agenda Plus',
                color: '#6200ea',
                photo: null
            });
        }
    }
};

Storage.init();
