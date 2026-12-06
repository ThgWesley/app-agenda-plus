// Backup e restauração dos dados (agendamentos, perfil e saídas).
// Funciona no formato original do app, onde os agendamentos ficam em
// 'clients'. O backup é um arquivo JSON no celular, para passar os dados
// de um aparelho para o outro sem depender de nuvem.

function collectBackupData() {
    const saidas = {};
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.indexOf('saidas_') === 0) {
            saidas[key] = Storage.get(key);
        }
    }
    return {
        app: 'agenda-plus',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
            clients: Storage.get('clients') || [],
            bookings: Storage.get('bookings') || [],
            profile: Storage.get('profile'),
            settings: Storage.get('settings'),
            saidas: saidas,
            preMigration: Storage.get('backup_antes_da_migracao_v1')
        }
    };
}

// No formato original, os agendamentos ficam em 'clients'.
function countBookings(backup) {
    const data = backup && backup.data ? backup.data : backup;
    const fromClients = Array.isArray(data.clients)
        ? data.clients.filter(c => c && (c.clientName !== undefined || c.date !== undefined)).length
        : 0;
    const fromBookings = Array.isArray(data.bookings) ? data.bookings.length : 0;
    return fromClients + fromBookings;
}

function renderBackupInfo() {
    const el = document.getElementById('backup-info');
    if (!el) return;
    const backup = collectBackupData();
    const n = countBookings(backup);
    el.innerText = `Neste aparelho: ${n} agendamento(s) salvo(s).`;
}

function exportBackup() {
    const backup = collectBackupData();
    const n = countBookings(backup);
    const today = new Date().toISOString().slice(0, 10);
    const filename = `agenda-plus-backup-${today}.json`;
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });

    // No iPhone, o download direto nem sempre salva o arquivo. Usa o menu
    // de compartilhar do próprio iPhone: ela escolhe onde salvar o arquivo
    // (Arquivos, WhatsApp, e-mail...). Só usa o download direto quando
    // o aparelho não oferece o compartilhamento.
    try {
        const file = new File([blob], filename, { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: 'Backup Agenda Plus' }).then(() => {
                alert(`Backup com ${n} agendamento(s) enviado. Guarde esse arquivo.`);
            }).catch(() => {
                // Ela fechou o menu sem escolher: não é erro, não faz nada.
            });
            return;
        }
    } catch (e) { /* cai para o download direto abaixo */ }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    alert(`Backup exportado com ${n} agendamento(s). Guarde esse arquivo.`);
}

function importBackupFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function() {
        try {
            const backup = JSON.parse(reader.result);
            const data = backup && backup.data;
            if (!data || (!Array.isArray(data.clients) && !Array.isArray(data.bookings))) {
                alert('Esse arquivo não é um backup válido do Agenda Plus.');
                return;
            }
            const n = countBookings(backup);
            if (!confirm(`Importar o backup com ${n} agendamento(s)? Os dados atuais deste aparelho serão substituídos.`)) return;

            if (Array.isArray(data.clients)) Storage.set('clients', data.clients);
            if (Array.isArray(data.bookings)) Storage.set('bookings', data.bookings);
            if (data.profile) Storage.set('profile', data.profile);
            if (data.settings) Storage.set('settings', data.settings);
            if (data.saidas) {
                Object.keys(data.saidas).forEach(k => Storage.set(k, data.saidas[k]));
            }
            if (data.preMigration) Storage.set('backup_antes_da_migracao_v1', data.preMigration);
            alert('Backup importado. O app vai recarregar.');
            location.reload();
        } catch (e) {
            alert('Não consegui ler esse arquivo de backup.');
        }
    };
    reader.readAsText(file);
    input.value = '';
}

renderBackupInfo();
