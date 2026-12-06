// Backup e restauração dos dados (clientes, agendamentos, perfil e saídas).
// O backup é um arquivo JSON no celular, para passar os dados de um
// aparelho para o outro sem depender de nuvem.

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
            clients: Storage.getClients(),
            bookings: Storage.getBookings(),
            profile: Storage.get('profile'),
            settings: Storage.get('settings'),
            saidas: saidas,
            // Cópia de segurança gravada antes da migração (se existir).
            preMigration: Storage.get('backup_antes_da_migracao_v1')
        }
    };
}

function renderBackupInfo() {
    const el = document.getElementById('backup-info');
    if (!el) return;
    const clients = Storage.getClients();
    const bookings = Storage.getBookings();
    const preMigration = Storage.get('backup_antes_da_migracao_v1');
    let text = `Neste aparelho: ${clients.length} cliente(s) · ${bookings.length} agendamento(s) salvo(s).`;
    if (Array.isArray(preMigration) && preMigration.length > 0) {
        text += ` Cópia de segurança da migração guardada (${preMigration.length} registro(s) originais).`;
    }
    if (bookings.length === 0 && clients.some(c => c && (c.clientName !== undefined || c.date !== undefined))) {
        text += ' Os agendamentos ainda estão no formato antigo.';
    }
    el.innerText = text;
}

function exportBackup() {
    const backup = collectBackupData();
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
                alert(`Backup com ${backup.data.clients.length} cliente(s) e ${backup.data.bookings.length} agendamento(s) enviado. Guarde esse arquivo.`);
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
    alert(`Backup exportado com ${backup.data.clients.length} cliente(s) e ${backup.data.bookings.length} agendamento(s). Guarde esse arquivo.`);
}

function importBackupFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    if (file.name && !/\.json$/i.test(file.name)) {
        alert('Escolha o arquivo de backup (.json), não outro arquivo como zip ou foto.');
        input.value = '';
        return;
    }
    const reader = new FileReader();
    reader.onload = function() {
        let backup;
        try {
            backup = JSON.parse(reader.result);
        } catch (e) {
            alert('Não consegui ler esse arquivo. Confira se é o arquivo agenda-plus-backup-AAAA-MM-DD.json exportado pelo app.');
            return;
        }
        const data = backup && backup.data;
        if (!data || (!Array.isArray(data.clients) && !Array.isArray(data.bookings))) {
            alert('Esse arquivo não é um backup válido do Agenda Plus.');
            return;
        }
        const nClients = (data.clients || []).length;
        const nBookings = (data.bookings || []).length;
        if (!confirm(`Importar o backup com ${nClients} cliente(s) e ${nBookings} agendamento(s)? Os dados atuais deste aparelho serão substituídos.`)) return;

        try {
            if (Array.isArray(data.clients)) Storage.set('clients', data.clients);
            if (Array.isArray(data.bookings) && data.bookings.length > 0) Storage.set('bookings', data.bookings);
            if (data.profile) Storage.set('profile', data.profile);
            if (data.settings) Storage.set('settings', data.settings);
            if (data.saidas) Object.keys(data.saidas).forEach(k => Storage.set(k, data.saidas[k]));
            if (data.preMigration && Array.isArray(data.preMigration) && data.preMigration.length > 0 && !Storage.get('backup_antes_da_migracao_v1')) {
                Storage.set('backup_antes_da_migracao_v1', data.preMigration);
            }
        } catch (e) {
            alert('Não consegui gravar o backup neste aparelho (pode ser falta de espaço). Nada foi apagado; os dados atuais continuam no app.');
            return;
        }

        if (typeof Storage.migrateIfNeeded === 'function') {
            try { Storage.migrateIfNeeded(); } catch (e) {}
        }
        alert('Backup importado. O app vai recarregar.');
        location.reload();
    };
    reader.onerror = function() {
        alert('Não consegui ler esse arquivo. Tente exportar o backup novamente.');
    };
    reader.readAsText(file);
    input.value = '';
}

renderBackupInfo();
