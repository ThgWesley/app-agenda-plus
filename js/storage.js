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
// - 'migration_v1_done' = marca que a migração já rodou (ela roda uma só vez).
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
    // 1. Roda uma única vez (marca 'migration_v1_done').
    // 2. Nunca sobrescreve um 'bookings' que já tenha dados.
    // 3. Grava uma cópia intacta dos dados originais em
    //    'backup_antes_da_migracao_v1' ANTES de mudar qualquer coisa.
    // 4. Leva o telefone do agendamento para o cadastro da pessoa.
    migrateIfNeeded: function() {
        if (this.get('migration_v1_done')) return;

        const raw = this.get('clients');
        const existingBookings = this.get('bookings');
        const hasBookings = Array.isArray(existingBookings) && existingBookings.length > 0;
        const looksLikeBookings = Array.isArray(raw) && raw.length > 0 &&
            raw[0] && (raw[0].clientName !== undefined || raw[0].date !== undefined);

        if (looksLikeBookings && !hasBookings) {
            // Cópia de segurança do formato original antes de mexer em nada.
            this.set('backup_antes_da_migracao_v1', raw);

            const bookings = raw;
            this.set('bookings', bookings);

            const people = [];
            const byName = {};
            bookings.forEach((b, i) => {
                const name = (b.clientName || '').trim();
                if (!name) return;
                const key = name.toLowerCase();
                if (byName[key]) {
                    // Completa o telefone do cadastro se outro agendamento tiver.
                    const person = byName[key];
                    if (!person.phone && b.phone) person.phone = b.phone;
                    return;
                }
                const person = { id: Date.now() + i, name: name, phone: b.phone || '', address: '' };
                byName[key] = person;
                people.push(person);
            });
            this.set('clients', people);
        }

        this.set('migration_v1_done', true);
    },

    // Restaura os dados originais a partir da cópia de segurança da migração.
    // Usado só se a migração tiver dado problema: devolve 'clients' ao
    // formato antigo (agendamentos) e limpa 'bookings' e a marca da migração.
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
