// Gerenciador de armazenamento local (LocalStorage)
//
// Dados:
// - 'clients'  = cadastro de pessoas: { id, name, phone, address }
// - 'bookings' = agendamentos: { id, photo, clientName, clientId, date, category,
//                 kitName, value, status, method, adicionais }
// - 'profile'  = { name, color, photo }
// - 'settings' = { splitPercentage }
// - 'saidas_YYYY_MM' = saídas do mês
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
    migrateIfNeeded: function() {
        const raw = this.get('clients');
        const looksLikeBookings = Array.isArray(raw) && raw.length > 0 &&
            raw[0] && (raw[0].clientName !== undefined || raw[0].date !== undefined);

        if (looksLikeBookings) {
            const bookings = raw;
            this.set('bookings', bookings);

            const people = [];
            const seen = {};
            bookings.forEach((b, i) => {
                const name = (b.clientName || '').trim();
                if (!name) return;
                const key = name.toLowerCase();
                if (seen[key]) return;
                seen[key] = true;
                people.push({ id: Date.now() + i, name: name, phone: '', address: '' });
            });
            this.set('clients', people);
        }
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
