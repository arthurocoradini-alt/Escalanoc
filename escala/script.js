function ensureArray(val) {
        if (!val) return [];
        if (Array.isArray(val)) return val.filter(x => x !== null && x !== undefined);
        return Object.values(val).filter(x => x !== null && x !== undefined);
    }

    const firebaseConfig = {
        apiKey: "AIzaSyDF9cplOENSgrOfRg2J4hhmtFYy51oznwQ",
        authDomain: "escalanoc-13f0d.firebaseapp.com",
        databaseURL: "https://escalanoc-13f0d-default-rtdb.firebaseio.com",
        projectId: "escalanoc-13f0d",
        storageBucket: "escalanoc-13f0d.firebasestorage.app",
        messagingSenderId: "514966448244",
        appId: "1:514966448244:web:d5cde192968434e50e0921",
        measurementId: "G-6NQTHVNEY7"
    };

    let db = null;
    let dbRef = null;
    let logsRef = null;
    let analytics = null;
    
    let currentUserRole = 'visitor'; 
    let currentLoggedUser = ''; 
    let userIP = "Buscando IP...";

    fetch('https://api.ipify.org?format=json').then(r => r.json()).then(d => { userIP = d.ip; }).catch(e => { userIP = "IP Desconhecido"; });

    try {
        const app = firebase.initializeApp(firebaseConfig);
        db = firebase.database();
        dbRef = db.ref('escala_v29'); 
        logsRef = db.ref('escala_logs');
        analytics = firebase.analytics();
        
        document.getElementById('dbStatus').innerHTML = "<span class='status-dot online'></span> DB Online";
        document.getElementById('dbStatus').style.color = "var(--secondary)";
    } catch(e) {
        document.getElementById('dbStatus').innerHTML = "<span class='status-dot offline'></span> Erro DB";
        document.getElementById('dbStatus').style.color = "var(--danger)";
        console.error("Erro no Firebase:", e);
    }

    const defaultHolidays = ["2026-01-01", "2026-02-02", "2026-02-17", "2026-04-03", "2026-04-21", "2026-05-01", "2026-06-04", "2026-06-13", "2026-08-11", "2026-09-07", "2026-10-12", "2026-11-02", "2026-11-15", "2026-11-20", "2026-12-25"];
    
    const defaultData = {
        teamA: ["Allan", "Arthur Orso", "Atos", "Edson", "Everton", "Filipe", "Joabe", "João Maciel"],
        teamB: ["Bruno Silvera", "David", "João Wolf", "Lucas", "Luiz Maggi", "Luiz Roberto", "Robson", "Ronysson"],
        teamItapemaMeiaNoite: ["Joabe", "Atos", "Everton", "João Vitor", "Lucas", "Bruno"], 
        teamNavegantes: ["Bruno", "João", "Jefferson", "Tiago", "Juliano"],
        plantaoTeam: ["Juliano", "Tiago", "Bruno Mondeiro", "Jefferson", "Joao Lucas"],
        rolesItapema: [{id:'lig', name:'Ligação', count:3, color:'#059669'}, {id:'self', name:'SELFLESS', count:2, color:'#2563eb'}, {id:'tec', name:'N1/TEC', count:2, color:'#d97706'}],
        rolesNavegantes: [{id:'conf', name:'Config. de equipamento', count:1, color:'#8b5cf6'}, {id:'ligNav', name:'Ligação', count:1, color:'#059669'}, {id:'selfNav', name:'Selfless', count:1, color:'#2563eb'}],
        rev: {name:'Revisão', color:'#0891b2', count:1},
        vacationsItapema: [], vacationsNavegantes: [], plantao: [], holidays: defaultHolidays, 
        randomPlantaoQty: 1, monthSeeds: {}, enableSundayItapema: true, enableSundayNavegantes: true,
        custom_users: [], os_history: []
    };

    let appData = JSON.parse(JSON.stringify(defaultData));

    function logAction(action, details = "") {
        if (currentUserRole !== 'admin' || !logsRef) return;
        logsRef.push({ timestamp: new Date().toISOString(), ip: userIP, action: action, details: details });
    }

    document.getElementById('userInput').addEventListener('keypress', function(e) { if(e.key === 'Enter') attemptAuth(); });
    document.getElementById('passInput').addEventListener('keypress', function(e) { if(e.key === 'Enter') attemptAuth(); });

    let isLoginMode = true;

    function toggleAuthMode() {
        isLoginMode = !isLoginMode;
        document.getElementById('authTitle').innerHTML = isLoginMode 
            ? '<svg class="svg-icon" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg> <span>Acesso Restrito</span>' 
            : '<svg class="svg-icon" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg> <span>Novo Cadastro</span>';
        document.getElementById('loginBtn').innerText = isLoginMode ? 'ENTRAR' : 'CADASTRAR';
        document.getElementById('toggleAuthBtn').innerText = isLoginMode ? 'Criar uma conta' : 'Já tenho uma conta';
        document.getElementById('loginError').style.display = 'none';
    }

    function attemptAuth() {
        const u = document.getElementById('userInput').value.trim();
        const p = document.getElementById('passInput').value.trim();
        const err = document.getElementById('loginError');
        const btn = document.getElementById('loginBtn');
        
        if(!u || !p) {
            showLoginError(err, btn, "Preencha usuário e senha.");
            return;
        }

        btn.innerText = "Aguarde...";

        if (!dbRef) {
            showLoginError(err, btn, "Banco de dados offline.");
            return;
        }

        dbRef.once('value').then(snapshot => {
            const data = snapshot.val() || {};
            let customUsers = ensureArray(data.custom_users);

            if (!isLoginMode) {
                if(u.toLowerCase() === 'noc' || customUsers.find(x => x.user.toLowerCase() === u.toLowerCase())) {
                    showLoginError(err, btn, "Este usuário já existe.");
                    return;
                }
                
                customUsers.push({ user: u, pass: p, role: 'visitor' });
                dbRef.child('custom_users').set(customUsers).then(() => {
                    alert("Cadastro realizado com sucesso! Faça login para entrar.");
                    document.getElementById('passInput').value = '';
                    toggleAuthMode();
                }).catch(e => {
                    showLoginError(err, btn, "Erro ao salvar no banco.");
                });
                return;
            }

            const foundUser = customUsers.find(x => x.user === u && x.pass === p);

            if(u === 'Noc' && p === '#sea3268#') {
                processLogin('admin', 'Admin (Noc)');
            } else if (foundUser) {
                processLogin(foundUser.role || 'visitor', foundUser.user);
            } else {
                showLoginError(err, btn, "Credenciais inválidas. Tente novamente.");
            }
        }).catch(e => { 
            console.error(e);
            showLoginError(err, btn, "Erro de conexão ao DB."); 
        });
    }

    function showLoginError(err, btn, msg) {
        err.style.display = 'block';
        err.innerText = msg;
        btn.innerText = isLoginMode ? "ENTRAR" : "CADASTRAR";
    }

    function processLogin(role, username) {
        document.getElementById('loginOverlay').style.display = 'none';
        document.body.classList.add('logged-in');
        
        if(role === 'admin') document.body.classList.add('admin-mode');
        else document.body.classList.remove('admin-mode');
        
        currentUserRole = role;
        currentLoggedUser = username;

        if(role === 'admin') logAction("LOGIN", `Admin acessou o painel.`); 
        initApp();
    }

    function initApp() {
        if(dbRef) {
            dbRef.on('value', (snapshot) => {
                const val = snapshot.val();
                if(val) {
                    appData = val;
                    appData.teamA = ensureArray(appData.teamA);
                    appData.teamB = ensureArray(appData.teamB);
                    appData.teamNavegantes = ensureArray(appData.teamNavegantes);
                    appData.plantaoTeam = ensureArray(appData.plantaoTeam);
                    
                    if(!appData.teamItapemaMeiaNoite) appData.teamItapemaMeiaNoite = ["Joabe", "Atos", "Everton", "João Vitor", "Lucas", "Bruno"];
                    appData.teamItapemaMeiaNoite = ensureArray(appData.teamItapemaMeiaNoite);
                    
                    if(appData.roles && !appData.rolesItapema) appData.rolesItapema = appData.roles;
                    appData.rolesItapema = ensureArray(appData.rolesItapema);
                    appData.rolesNavegantes = ensureArray(appData.rolesNavegantes);
                    
                    if(appData.vacations && !appData.vacationsItapema) appData.vacationsItapema = appData.vacations;
                    appData.vacationsItapema = ensureArray(appData.vacationsItapema);
                    appData.vacationsNavegantes = ensureArray(appData.vacationsNavegantes);
                    
                    appData.holidays = ensureArray(appData.holidays);
                    appData.plantao = ensureArray(appData.plantao);
                    appData.custom_users = ensureArray(appData.custom_users);
                    appData.os_history = ensureArray(appData.os_history);

                    if(!appData.rev) appData.rev = {name:'Revisão', color:'#0891b2', count:1};
                    if(!appData.monthSeeds) appData.monthSeeds = {}; 
                    if(appData.enableSundayItapema === undefined) appData.enableSundayItapema = true; 
                    if(appData.enableSundayNavegantes === undefined) appData.enableSundayNavegantes = true; 
                } else {
                    if(currentUserRole === 'admin') saveToDB();
                }
                renderSchedules(false); 
                renderSettings(); 
                renderCustomUsers();
                renderOsHistory();
            }, (error) => {
                console.error(error);
                alert("ERRO DE FIREBASE (Leitura):\n" + error.message + "\n\nVá no painel do Firebase -> Realtime Database -> Regras e coloque '.read': true e '.write': true.");
            });
        }
    }

    function saveToDB(isNivelamento = false) {
        if(currentUserRole !== 'admin') return; 
        if(dbRef) {
            document.getElementById('dbStatus').innerText = "Salvando...";
            dbRef.set(appData).then(() => {
                document.getElementById('dbStatus').innerHTML = "<span class='status-dot online'></span> DB Online";
                if(!isNivelamento) logAction("SALVOU_DADOS", "Configurações da escala foram alteradas.");
            }).catch(error => {
                document.getElementById('dbStatus').innerHTML = "<span class='status-dot offline'></span> Erro";
                alert("ERRO DE FIREBASE (Gravação):\n" + error.message + "\n\nO banco de dados está bloqueando o salvamento.\nVá no painel do Firebase -> Realtime Database -> Regras e coloque '.read': true e '.write': true.");
            });
        }
    }

    function saveOsHistoryToDB() {
        if(dbRef && appData.os_history) {
            dbRef.child('os_history').set(appData.os_history).catch(error => {
                alert("ERRO AO SALVAR O.S. NO FIREBASE:\n" + error.message);
            });
        }
    }

    let dadosExtraidosOcr = [];

    function processarArquivoHtml(event) {
        const file = event.target.files[0];
        if(!file) return;

        const status = document.getElementById('statusOcr');
        status.style.display = 'inline-block';
        status.style.color = "var(--warning)";
        status.innerText = "Lendo arquivo HTML...";

        const reader = new FileReader();
        reader.onload = function(e) {
            let htmlContent = e.target.result;
            
            htmlContent = htmlContent.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
            htmlContent = htmlContent.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');

            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = htmlContent;
            
            const textContent = tempDiv.innerText || tempDiv.textContent;
            
            document.getElementById('inputDadosOcr').value = textContent;
            
            status.style.color = "#2ecc71";
            status.innerText = "HTML lido com sucesso!";
            setTimeout(() => status.style.display = 'none', 3000);

            processarTextoOcr(); 
        };
        reader.readAsText(file);
        
        event.target.value = ''; 
    }

    function limparRevisao() {
        document.getElementById('inputDadosOcr').value = '';
        dadosExtraidosOcr = [];
        renderTabelaOcr();
    }

    function processarTextoOcr() {
        let text = document.getElementById('inputDadosOcr').value;
        if(!text.trim()) { alert("Cole ou extraia algum texto primeiro!"); return; }

        dadosExtraidosOcr = [];

        text = text.replace(/body\s*\{[\s\S]*?\}/gi, ''); 
        text = text.replace(/\.[a-zA-Z0-9_-]+\s*\{[\s\S]*?\}/gi, '');
        text = text.replace(/Success/gi, '\n');
        text = text.replace(/Failure/gi, '\n');
        text = text.replace(/ONU Name:?\s*/gi, '');
        text = text.replace(/OperationLogsNo.*?TerminalOperation/gi, '\n'); 

        text = text.replace(/([^:\n\s\]])\s*([A-Z0-9\-\:\[\]\/_]+:\s*\(\d{4,7}\))/g, '$1\n$2'); 
        text = text.replace(/([^:\n\s\]])\s*(\(\d{4,7}\)\s*[A-Za-z])/g, '$1\n$2'); 

        const lines = text.split('\n');

        lines.forEach(line => {
            let cleanLine = line.trim();
            if(cleanLine.length < 5) return;

            cleanLine = cleanLine.replace(/,\s*authorization.*/gi, '');
            cleanLine = cleanLine.replace(/,\s*auth.*/gi, '');
            cleanLine = cleanLine.replace(/,\s*alias.*/gi, '');

            const regex = /(?:.*?)([A-Z0-9\-\:\[\]\/\._]+)?\s*:?\s*\((\d{4,7})\)\s*([^-]+?)\s*-\s*(.*)/i;
            const match = cleanLine.match(regex);

            if (match) {
                let circuitoBruto = (match[1] || "").replace(/[:\s]+$/, '').trim();
                
                circuitoBruto = circuitoBruto.replace(/^.*?(?=FH-|IEA-|PON|S\d+)/i, '');
                
                if (!/[-:\[\]]/.test(circuitoBruto)) {
                    circuitoBruto = "";
                }

                let codCliente = match[2].trim();
                let planoBruto = match[4];

                let planoLimpo = planoBruto.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
                
                planoLimpo = planoLimpo.split(/\(\d{4,7}\)/)[0].trim();
                planoLimpo = planoLimpo.replace(/\s*\(\d{2}\.\d{2}\).*$/, '').trim();
                planoLimpo = planoLimpo.replace(/\s*-\s*$/, '').trim();

                if(!dadosExtraidosOcr.some(d => d.codCliente === codCliente)) {
                    dadosExtraidosOcr.push({
                        circuito: circuitoBruto,
                        plano: planoLimpo,
                        sinal: '',
                        protocolo: '',
                        codCliente: codCliente
                    });
                }
            }
        });

        renderTabelaOcr();
    }

    async function processarImagemOcr(event) {
        const file = event.target.files[0];
        if(!file) return;

        const status = document.getElementById('statusOcr');
        status.style.display = 'inline-block';
        status.style.color = "var(--warning)";
        status.innerText = "Lendo imagem... Aguarde (pode demorar alguns segundos).";

        try {
            const result = await Tesseract.recognize(file, 'por', {
                logger: m => {
                    if(m.status === 'recognizing text') {
                        status.innerText = `Lendo imagem... ${Math.round(m.progress * 100)}%`;
                    }
                }
            });
            
            document.getElementById('inputDadosOcr').value = result.data.text;
            
            status.style.color = "#2ecc71";
            status.innerText = "Leitura concluída com sucesso!";
            setTimeout(() => status.style.display = 'none', 3000);
            
            processarTextoOcr();
            
        } catch (err) {
            console.error(err);
            status.style.color = "var(--danger)";
            status.innerText = "Erro ao processar imagem.";
            setTimeout(() => status.style.display = 'none', 3000);
        }
        
        event.target.value = ''; 
    }

    function renderTabelaOcr() {
        const area = document.getElementById('resultadoAreaOcr');
        const tbody = document.getElementById('corpoTabelaOcr');
        const btnExp = document.getElementById('btnExportarOcr');

        if(dadosExtraidosOcr.length === 0) {
            area.style.display = 'none';
            btnExp.style.display = 'none';
            return;
        }

        tbody.innerHTML = dadosExtraidosOcr.map(d => `
            <tr style="border-bottom: 1px solid #333;">
                <td style="padding: 12px 16px; color: #fff;">${d.circuito}</td>
                <td style="padding: 12px 16px; color: #fff;">${d.plano}</td>
                <td style="padding: 12px 16px; color: #fff;">${d.sinal}</td>
                <td style="padding: 12px 16px; color: #fff;">${d.protocolo}</td>
                <td style="padding: 12px 16px; color: #fff;">${d.codCliente}</td>
            </tr>
        `).join('');

        area.style.display = 'block';
        btnExp.style.display = 'inline-block';
    }

    function exportarExcelOcr() {
        if(dadosExtraidosOcr.length === 0) return;
        
        const wsData = dadosExtraidosOcr.map(d => ({
            "Circuito": d.circuito,
            "Nº Plano": d.plano,
            "Sinal": d.sinal,
            "Protocolo Instalação": d.protocolo,
            "Código Cliente": d.codCliente
        }));

        const ws = XLSX.utils.json_to_sheet(wsData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Dados OCR");
        XLSX.writeFile(wb, `Extracao_OCR_${new Date().getTime()}.xlsx`);
    }
    
    function renderCustomUsers() {
        const list = document.getElementById('custom-users-list');
        let customUsers = ensureArray(appData.custom_users);

        if(customUsers.length === 0) {
            list.innerHTML = `<p style="font-size:0.8rem; color:var(--text-dim); font-style:italic;">Nenhum usuário extra criado.</p>`;
            return;
        }
        list.innerHTML = customUsers.map((u, i) => `
            <div class="input-row" style="background: rgba(255,255,255,0.02); padding: 10px; border-radius: 8px; align-items: center; flex-wrap: wrap;">
                <input type="text" value="${u.user}" readonly style="flex:1; min-width: 120px; border:none; background:transparent; color:#fff;">
                <input type="text" value="${u.pass}" readonly style="flex:1; min-width: 120px; border:none; background:transparent; color:#fff;">
                
                <span style="font-size: 0.7rem; font-weight: bold; padding: 4px 8px; border-radius: 4px; background: ${u.role === 'admin' ? 'rgba(59,130,246,0.2)' : 'rgba(255,255,255,0.1)'}; color: ${u.role === 'admin' ? 'var(--primary)' : 'var(--text-dim)'};">${u.role === 'admin' ? 'Admin' : 'Visualização'}</span>
                
                <div style="display:flex; gap:5px;">
                    <button class="btn" style="border: 1px solid var(--border); background: transparent; color: var(--text-main); font-size: 0.7rem; padding: 4px 8px;" onclick="toggleUserRole(${i})">${u.role === 'admin' ? 'Tornar Visualização' : 'Tornar Admin'}</button>
                    <button class="btn-danger" style="padding: 4px 8px;" onclick="deleteCustomUser(${i})">Excluir</button>
                </div>
            </div>
        `).join('');
    }

    function addCustomUser() {
        if(currentUserRole !== 'admin') return;
        const u = document.getElementById('new-user-name').value.trim();
        const p = document.getElementById('new-user-pass').value.trim();
        if(u && p) {
            appData.custom_users = ensureArray(appData.custom_users);
            appData.custom_users.push({ user: u, pass: p, role: 'visitor' }); 
            document.getElementById('new-user-name').value = '';
            document.getElementById('new-user-pass').value = '';
            saveToDB();
        } else {
            alert("Preencha o Nome de Usuário e a Senha.");
        }
    }

    function toggleUserRole(index) {
        if(currentUserRole !== 'admin') return;
        appData.custom_users = ensureArray(appData.custom_users);
        const currentRole = appData.custom_users[index].role;
        appData.custom_users[index].role = currentRole === 'admin' ? 'visitor' : 'admin';
        saveToDB();
    }

    function deleteCustomUser(index) {
        if(currentUserRole === 'admin' && confirm("Deseja realmente excluir este usuário?")) {
            appData.custom_users.splice(index, 1);
            saveToDB();
        }
    }

    function switchOsTab(tab) {
        if(tab === 'nova') {
            document.getElementById('os-tab-nova').style.display = 'block';
            document.getElementById('os-tab-historico').style.display = 'none';
            document.getElementById('btn-os-nova').classList.add('active');
            document.getElementById('btn-os-hist').classList.remove('active');
        } else {
            document.getElementById('os-tab-nova').style.display = 'none';
            document.getElementById('os-tab-historico').style.display = 'block';
            document.getElementById('btn-os-hist').classList.add('active');
            document.getElementById('btn-os-nova').classList.remove('active');
        }
    }

    function generateOS() {
        const d = {           
            nome_cliente: document.getElementById('os-nome').value,
			contato: document.getElementById('os-contato').value,          
            numero: document.getElementById('os-numero').value,
            endereco: document.getElementById('os-endereco').value,
            ponto_referencia: document.getElementById('os-ref').value,
            cto_porta: document.getElementById('os-cto').value,
            sinal_onu: document.getElementById('os-sinal').value,
            horario_queda: document.getElementById('os-horario').value,
            tipo_problema: document.getElementById('os-problema').value,
            data_agendamento: document.getElementById('os-data').value,
            periodo_agendamento: document.getElementById('os-periodo').value,
			média_cto: document.getElementById('os-média').value,
            nome_tecnico: document.getElementById('os-tecnico').value,
            descricao_complementar: document.getElementById('os-desc').value,
        };

        if (!d.nome_cliente || !d.endereco) {
            alert('Por favor, preencha pelo menos o Nome do Cliente e o Endereço!');
            return;
        }

        const dataFormatada = d.data_agendamento ? new Date(d.data_agendamento + 'T12:00:00').toLocaleDateString('pt-BR') : '';

        const txtPadrao = `NOME: ${d.nome_cliente}
CONTATO: ${d.contato}
NÚMERO: ${d.numero}
ENDEREÇO: ${d.endereco}
REFERÊNCIA: ${d.ponto_referencia}
CTO: ${d.cto_porta}
SINAL CTO: ${d.sinal_onu}
HORÁRIO DA QUEDA: ${d.horario_queda}
MÉDIA: ${d.média_cto}
NOME DO TÉCNICO: ${d.nome_tecnico}
DESCRIÇÃO: ${d.descricao_complementar}`;

        const txtSlack = `${d.nome_cliente} - ${d.endereco} - ${d.tipo_problema} - ${d.horario_queda} - ${dataFormatada} - ${d.periodo_agendamento} - ${d.média_cto} - ${d.nome_tecnico} `;

        document.getElementById('os-output-standard').innerText = txtPadrao;
        document.getElementById('os-output-slack').innerText = txtSlack;
        document.getElementById('generated-os-container').style.display = 'grid';

        const novaOS = {
            id: Date.now().toString(),
            autor: currentLoggedUser, 
            date: new Date().toLocaleString('pt-BR'),
            cliente: d.nome_cliente,
            endereco: d.endereco,
            cto: d.cto_porta,
            problema: d.tipo_problema,
            tecnico: d.nome_tecnico
        };

        appData.os_history = ensureArray(appData.os_history);
        appData.os_history.unshift(novaOS);
        
        if(appData.os_history.length > 100) appData.os_history.pop();
        
        renderOsHistory(); // Atualiza a tela imediatamente
        saveOsHistoryToDB();
    }

    function renderOsHistory() {
        let historyToShow = ensureArray(appData.os_history);
        
        if (currentUserRole !== 'admin') {
            historyToShow = historyToShow.filter(os => os.autor === currentLoggedUser);
            document.getElementById('history-visibility-text').innerText = "criadas por você";
        } else {
            document.getElementById('history-visibility-text').innerText = "criadas por toda a equipe (Visão Admin)";
        }

        document.getElementById('os-history-count').innerText = historyToShow.length;
        
        const tbody = document.getElementById('os-history-table');
        if(historyToShow.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 20px;">Nenhum histórico encontrado.</td></tr>`;
            return;
        }

        const showDelete = currentUserRole === 'admin';

        tbody.innerHTML = historyToShow.map((os, i) => {
            const originalIndex = appData.os_history.findIndex(x => x.id === os.id);
            return `
            <tr style="border-bottom: 1px solid var(--border);">
                <td style="color:var(--text-dim); font-size:0.75rem;">${os.date}</td>
                <td><span style="background:rgba(255,255,255,0.1); padding:2px 6px; border-radius:4px; font-size:0.7rem;">${os.autor || 'Desconhecido'}</span></td>
                <td style="font-weight:bold; color:var(--primary);">${os.cliente}</td>
                <td>${os.endereco}</td>
                <td>${os.cto}</td>
                <td>${os.problema}</td>
                <td>${os.tecnico}</td>
                <td class="admin-only" style="display: ${showDelete ? 'table-cell' : 'none'}"><button class="btn-danger" style="padding: 4px 8px; font-size:0.7rem;" onclick="deleteOsHistory(${originalIndex})">Excluir</button></td>
            </tr>
        `}).join('');
    }

    function deleteOsHistory(index) {
        if(currentUserRole === 'admin' && confirm("Deseja apagar esta O.S. do histórico?")) {
            appData.os_history.splice(index, 1);
            renderOsHistory(); // Atualiza a tela imediatamente
            saveOsHistoryToDB();
        }
    }
    
    function clearMyOsHistory() {
        if(!appData.os_history || appData.os_history.length === 0) return;
        
        const myOsCount = appData.os_history.filter(os => os.autor === currentLoggedUser).length;
        
        if(myOsCount === 0) {
            alert("Você não possui nenhuma O.S. no histórico para limpar.");
            return;
        }

        if(confirm(`Tem certeza que deseja apagar todas as suas ${myOsCount} O.S. do histórico?\n(As de outros usuários serão mantidas)`)) {
            appData.os_history = appData.os_history.filter(os => os.autor !== currentLoggedUser);
            renderOsHistory(); // Atualiza a tela imediatamente
            saveOsHistoryToDB();
        }
    }

    function clearOSForm() {
        const inputs = document.querySelectorAll('#os-generator input, #os-generator textarea');
        inputs.forEach(i => i.value = '');
        document.getElementById('generated-os-container').style.display = 'none';
    }

    function copyTextOS(elementId, btnElement) {
        const text = document.getElementById(elementId).innerText;
        navigator.clipboard.writeText(text).then(() => {
            const originalText = btnElement.innerText;
            btnElement.innerText = "Copiado!";
            btnElement.style.background = "#10b981"; 
            setTimeout(() => {
                btnElement.innerText = originalText;
                btnElement.style.background = "var(--primary)";
            }, 2000);
        }).catch(() => { alert("Erro ao copiar o texto."); });
    }

    let currentSeed = 1;
    function getPseudoRandom() { currentSeed = (currentSeed * 9301 + 49297) % 233280; return currentSeed / 233280; }

    function pickBestCandidate(pool, stats, statKey) {
        if (pool.length === 0) return null;
        let candidates = pool.sort(() => 0.5 - getPseudoRandom());
        candidates.sort((a, b) => {
            let valA = stats[a] ? (statKey === 'rev' ? stats[a].rev : (stats[a][statKey] || 0)) : 0;
            let valB = stats[b] ? (statKey === 'rev' ? stats[b].rev : (stats[b][statKey] || 0)) : 0;
            return valA - valB;
        });
        return candidates[0];
    }

    function renderSchedules(recalculate = false) {
        const mes = parseInt(document.getElementById('monthSelect').value);
        const year = 2026;
        document.getElementById('monthTitle').innerText = document.getElementById('monthSelect').options[mes].text;

        if (recalculate && currentUserRole === 'admin') {
            if (!appData.monthSeeds) appData.monthSeeds = {};
            appData.monthSeeds[mes] = Math.floor(Math.random() * 999999);
        }
        let baseSeed = (appData.monthSeeds && appData.monthSeeds[mes]) ? appData.monthSeeds[mes] : (year * 100 + mes);

        let statsItapema = {}; 
        [...new Set([...ensureArray(appData.teamA), ...ensureArray(appData.teamB)])].forEach(n => {
            statsItapema[n] = {rev:0, total:0, navegantes:0};
            ensureArray(appData.rolesItapema).forEach(r => statsItapema[n][r.id] = 0);
        });

        let statsNavegantes = {};
        [...new Set([...ensureArray(appData.teamNavegantes), ...ensureArray(appData.plantaoTeam)])].forEach(n => {
            statsNavegantes[n] = {total:0, plantao:0};
            ensureArray(appData.rolesNavegantes).forEach(r => statsNavegantes[n][r.id] = 0);
        });

        currentSeed = baseSeed; 
        renderItapema(year, mes, statsItapema);
        
        currentSeed = baseSeed + 5000; 
        renderNavegantes(year, mes, statsNavegantes);
        
        renderStatsTableItapema(statsItapema);
        renderStatsTableNavegantes(statsNavegantes);
        renderLegends();

        if(recalculate && currentUserRole === 'admin') {
            saveToDB(true); 
            logAction("DADOS_NIVELADOS", "O Admin rodou a função de Nivelar & Distribuir no mês de " + document.getElementById('monthSelect').options[mes].text);
        }
    }

    function renderItapema(year, mes, stats) {
        const firstDay = new Date(year, mes, 1).getDay();
        const daysInMonth = new Date(year, mes + 1, 0).getDate();
        const allPeople = Object.keys(stats);
        
        const colorNavegantes = "#8b5cf6"; // Roxo da Meia Noite

        let html = "";
        for(let i=0; i<firstDay; i++) html += `<div class="day-card" style="visibility:hidden; border:none;"></div>`;

        for(let d=1; d<=daysInMonth; d++) {
            const date = new Date(year, mes, d);
            const dateStr = `${year}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const isSunday = (date.getDay() === 0);
            const isHoliday = ensureArray(appData.holidays).includes(dateStr);
            
            if (isSunday && appData.enableSundayItapema === false) {
                html += `<div class="day-card" style="opacity: 0.4; border-color: transparent;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                        <span style="color:#666; font-weight:bold;">${d}</span>
                        <span style="font-size:0.55rem; color:#666">DOMINGO</span>
                    </div>
                    <div style="text-align:center; font-size:0.75rem; color:var(--text-dim); margin-top:20px; font-weight:bold;">FECHADO</div>
                </div>`;
                continue;
            }

            const startOfYear = new Date(year, 0, 1);
            const dayOfYear = Math.floor(((date - startOfYear) + ((startOfYear.getTimezoneOffset() - date.getTimezoneOffset()) * 60000)) / 86400000);
            const isTeamA = (dayOfYear % 2 === 0);
            const teamWorking = isTeamA ? ensureArray(appData.teamA) : ensureArray(appData.teamB);

            const onVacation = allPeople.filter(p => ensureArray(appData.vacationsItapema).some(v => v.person === p && dateStr >= v.start && dateStr <= v.end));

            let poolMeiaNoite = teamWorking.filter(p => ensureArray(appData.teamItapemaMeiaNoite).includes(p) && !onVacation.includes(p));
            let poolDia = teamWorking.filter(p => !ensureArray(appData.teamItapemaMeiaNoite).includes(p) && !onVacation.includes(p));
            
            let assigned = {};

            let pMeiaNoite = pickBestCandidate(poolMeiaNoite, stats, 'navegantes');
            if (pMeiaNoite) {
                assigned[pMeiaNoite] = colorNavegantes;
                stats[pMeiaNoite].navegantes++;
                stats[pMeiaNoite].total++;
                poolMeiaNoite = poolMeiaNoite.filter(x => x !== pMeiaNoite);
            }

            if (isSunday) {
                let pDia = pickBestCandidate(poolDia, stats, 'navegantes');
                if (pDia) {
                    assigned[pDia] = colorNavegantes;
                    stats[pDia].navegantes++;
                    stats[pDia].total++;
                    poolDia = poolDia.filter(x => x !== pDia);
                }
            }

            let poolGeral = [...poolDia, ...poolMeiaNoite];

            for(let i=0; i<appData.rev.count; i++) { 
                const p = pickBestCandidate(poolGeral, stats, 'rev');
                if (p) { assigned[p] = appData.rev.color; stats[p].rev++; stats[p].total++; poolGeral = poolGeral.filter(x => x !== p); }
            }

            ensureArray(appData.rolesItapema).forEach(r => { 
                for(let i=0; i<r.count; i++) { 
                    const p = pickBestCandidate(poolGeral, stats, r.id);
                    if (p) { assigned[p] = r.color; stats[p][r.id]++; stats[p].total++; poolGeral = poolGeral.filter(x => x !== p); }
                } 
            });

            poolGeral.forEach(p => { if(stats[p]) stats[p].total++; });
            
            const workingBadges = teamWorking.map(m => {
                if(onVacation.includes(m)) return `<div class="badge badge-vacation"><span>${m}</span> <svg class="svg-icon badge-icon" viewBox="0 0 24 24"><path d="M12 2v10"></path><path d="M12 12a10 10 0 0 0 10-10H2a10 10 0 0 0 10 10z"></path><path d="M12 12v10"></path><path d="M2 22h20"></path></svg></div>`; 
                const color = assigned[m] || 'rgba(255,255,255,0.08)';
                return `<div class="badge" style="background:${color}"><span>${m}</span></div>`;
            }).join('');

            html += `<div class="day-card ${isHoliday?'day-holiday':''}">
                <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                    <span style="color:${isTeamA?'#38bdf8':'#34d399'}; font-weight:bold;">${d}</span>
                    <span style="font-size:0.55rem; color:#666">${isHoliday?'FERIADO':('EQ '+(isTeamA?'A':'B'))}</span>
                </div>
                ${workingBadges}
            </div>`;
        }
        document.getElementById('calendarBody-itapema').innerHTML = html;
    }

    function renderNavegantes(year, mes, stats) {
        const firstDay = new Date(year, mes, 1).getDay();
        const daysInMonth = new Date(year, mes + 1, 0).getDate();
        const allPeople = Object.keys(stats);

        let html = "";
        for(let i=0; i<firstDay; i++) html += `<div class="day-card" style="visibility:hidden; border:none;"></div>`;

        let previousDayPlantonistas = []; 

        for(let d=1; d<=daysInMonth; d++) {
            const date = new Date(year, mes, d);
            const dateStr = `${year}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const isSunday = (date.getDay() === 0);
            const isSaturday = (date.getDay() === 6);
            const isHoliday = ensureArray(appData.holidays).includes(dateStr);
            
            if (isSunday && appData.enableSundayNavegantes === false) {
                html += `<div class="day-card" style="opacity: 0.4; border-color: transparent;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                        <span style="color:#666; font-weight:bold;">${d}</span>
                        <span style="font-size:0.55rem; color:#666">DOMINGO</span>
                    </div>
                    <div style="text-align:center; font-size:0.75rem; color:var(--text-dim); margin-top:20px; font-weight:bold;">FECHADO</div>
                </div>`;
                continue;
            }

            const teamWorking = ensureArray(appData.teamNavegantes);
            const onVacation = allPeople.filter(p => ensureArray(appData.vacationsNavegantes).some(v => v.person === p && dateStr >= v.start && dateStr <= v.end));
            const manualPlantonistas = allPeople.filter(p => ensureArray(appData.plantao).some(plt => plt.person === p && plt.date === dateStr));

            let dailyPlantonistas = [...manualPlantonistas];
            const needPlantao = (isSaturday || isHoliday);
            if (needPlantao && dailyPlantonistas.length < appData.randomPlantaoQty) {
                let poolPlantao = ensureArray(appData.plantaoTeam).filter(p => !onVacation.includes(p) && !dailyPlantonistas.includes(p) && !previousDayPlantonistas.includes(p));
                while (dailyPlantonistas.length < appData.randomPlantaoQty && poolPlantao.length > 0) {
                    const picked = pickBestCandidate(poolPlantao, stats, 'plantao');
                    if (picked) { dailyPlantonistas.push(picked); stats[picked].plantao++; poolPlantao = poolPlantao.filter(p => p !== picked); }
                }
            }
            manualPlantonistas.forEach(p => { if(stats[p]) stats[p].plantao++; });
            previousDayPlantonistas = needPlantao ? [...dailyPlantonistas] : [];

            let pool = teamWorking.filter(p => !onVacation.includes(p));
            let assigned = {};

            ensureArray(appData.rolesNavegantes).forEach(r => { 
                for(let i=0; i<r.count; i++) { 
                    const p = pickBestCandidate(pool, stats, r.id);
                    if (p) { assigned[p] = r.color; stats[p][r.id]++; stats[p].total++; pool = pool.filter(x => x !== p); }
                } 
            });

            pool.forEach(p => { if(stats[p]) stats[p].total++; });
            
            const workingBadges = teamWorking.map(m => {
                if(onVacation.includes(m)) return `<div class="badge badge-vacation"><span>${m}</span> <svg class="svg-icon badge-icon" viewBox="0 0 24 24"><path d="M12 2v10"></path><path d="M12 12a10 10 0 0 0 10-10H2a10 10 0 0 0 10 10z"></path><path d="M12 12v10"></path><path d="M2 22h20"></path></svg></div>`; 
                const color = assigned[m] || 'rgba(255,255,255,0.08)';
                return `<div class="badge" style="background:${color}"><span>${m}</span></div>`;
            }).join('');

            const plantaoBadges = dailyPlantonistas.map(m => `<div class="badge badge-plantao"><span>${m}</span> <svg class="svg-icon badge-icon" viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg></div>`).join('');

            html += `<div class="day-card ${isHoliday?'day-holiday':''}">
                <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                    <span style="color:#38bdf8; font-weight:bold;">${d}</span>
                    <span style="font-size:0.55rem; color:#666">${isHoliday?'FERIADO':'TODOS'}</span>
                </div>
                ${workingBadges}
                ${plantaoBadges ? '<div style="border-top:1px dashed #444; margin:4px 0"></div>' + plantaoBadges : ''}
            </div>`;
        }
        document.getElementById('calendarBody-navegantes').innerHTML = html;
    }

    function renderStatsTableItapema(stats) {
        let header = `<th>Nome</th><th>Nav.</th><th>Rev.</th>`;
        ensureArray(appData.rolesItapema).forEach(r => header += `<th>${r.name}</th>`);
        header += `<th>Total</th>`;

        let rows = Object.keys(stats).sort().map(n => {
            let row = `<td>${n}</td><td>${stats[n].navegantes}</td><td>${stats[n].rev}</td>`;
            ensureArray(appData.rolesItapema).forEach(r => row += `<td>${stats[n][r.id]}</td>`);
            row += `<td>${stats[n].total}</td>`;
            return `<tr>${row}</tr>`;
        }).join('');
        document.getElementById('statsContainerItapema').innerHTML = `<table><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table>`;
    }

    function renderStatsTableNavegantes(stats) {
        let header = `<th>Nome</th><th>Plantão</th>`;
        ensureArray(appData.rolesNavegantes).forEach(r => header += `<th>${r.name}</th>`);
        header += `<th>Total</th>`;

        let rows = Object.keys(stats).sort().map(n => {
            let row = `<td>${n}</td><td>${stats[n].plantao}</td>`;
            ensureArray(appData.rolesNavegantes).forEach(r => row += `<td>${stats[n][r.id]}</td>`);
            row += `<td>${stats[n].total}</td>`;
            return `<tr>${row}</tr>`;
        }).join('');
        document.getElementById('statsContainerNavegantes').innerHTML = `<table><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table>`;
    }

    function renderLogs() {
        if(!logsRef) return;
        logsRef.limitToLast(50).once('value', snapshot => {
            const logs = snapshot.val();
            let html = "";
            if(logs) {
                const sortedLogs = Object.values(logs).sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp));
                sortedLogs.forEach(l => {
                    const dataFormatada = new Date(l.timestamp).toLocaleString('pt-BR');
                    html += `<tr>
                        <td style="white-space:nowrap">${dataFormatada}</td>
                        <td style="color:var(--primary); font-weight:bold">${l.action}</td>
                        <td style="font-family:monospace; color:var(--text-dim)">${l.ip}</td>
                        <td style="font-size:0.75rem">${l.details}</td>
                    </tr>`;
                });
            } else { html = "<tr><td colspan='4'>Nenhum log encontrado.</td></tr>"; }
            document.getElementById('logsTableBody').innerHTML = html;
        });
    }

    function exportFile(type) {
        let activeAreaId = document.getElementById('calendar-itapema').classList.contains('active') ? 'captureArea-itapema' : 'captureArea-navegantes';
        let headerId = document.getElementById('calendar-itapema').classList.contains('active') ? 'pdfHeader-itapema' : 'pdfHeader-navegantes';
        
        const area = document.getElementById(activeAreaId);
        const monthText = document.getElementById('monthSelect').options[document.getElementById('monthSelect').selectedIndex].text;
        
        document.getElementById(headerId).style.display = 'block';
        
        if(type === 'img') {
            html2canvas(area, { backgroundColor: '#0f111a', scale: 2 }).then(canvas => {
                const link = document.createElement('a'); 
                link.download = `Escala_${monthText}.png`; 
                link.href = canvas.toDataURL(); 
                link.click();
                document.getElementById(headerId).style.display = 'none';
            });
        }
    }

    function renderSettings() {
        const checkSundayItapema = document.getElementById('enableSundayItapemaCheck');
        if(checkSundayItapema) checkSundayItapema.checked = appData.enableSundayItapema;

        const checkSundayNav = document.getElementById('enableSundayNavCheck');
        if(checkSundayNav) checkSundayNav.checked = appData.enableSundayNavegantes;

        const rT = (k, id) => document.getElementById(id).innerHTML = ensureArray(appData[k]).map((n,i) => `<div class="input-row"><input value="${n}" onchange="appData.${k}[${i}]=this.value; renderSettings(); renderSchedules(); saveToDB()"><button class="btn-danger" onclick="appData.${k}.splice(${i},1); renderSettings(); renderSchedules(); saveToDB()">×</button></div>`).join('');
        
        rT('teamA', 'teamA-list'); 
        rT('teamB', 'teamB-list'); 
        rT('teamItapemaMeiaNoite', 'teamItapemaMeiaNoite-list'); 
        rT('teamNavegantes', 'teamNavegantes-list'); 
        rT('plantaoTeam', 'plantaoTeam-list');

        document.getElementById('rolesItapema-list').innerHTML = ensureArray(appData.rolesItapema).map((r,i) => `
            <div class="input-row">
                <input type="color" value="${r.color}" style="width:40px" onchange="appData.rolesItapema[${i}].color=this.value; renderSettings(); renderSchedules(); saveToDB()">
                <input value="${r.name}" onchange="appData.rolesItapema[${i}].name=this.value; renderSettings(); renderSchedules(); saveToDB()">
                <input type="number" value="${r.count}" style="width:50px" onchange="appData.rolesItapema[${i}].count=this.value; renderSettings(); renderSchedules(); saveToDB()">
                <button class="btn-danger" onclick="removeRole('Itapema', ${i})">×</button>
            </div>
        `).join('');

        document.getElementById('rolesNavegantes-list').innerHTML = ensureArray(appData.rolesNavegantes).map((r,i) => `
            <div class="input-row">
                <input type="color" value="${r.color}" style="width:40px" onchange="appData.rolesNavegantes[${i}].color=this.value; renderSettings(); renderSchedules(); saveToDB()">
                <input value="${r.name}" onchange="appData.rolesNavegantes[${i}].name=this.value; renderSettings(); renderSchedules(); saveToDB()">
                <input type="number" value="${r.count}" style="width:50px" onchange="appData.rolesNavegantes[${i}].count=this.value; renderSettings(); renderSchedules(); saveToDB()">
                <button class="btn-danger" onclick="removeRole('Navegantes', ${i})">×</button>
            </div>
        `).join('');

        document.getElementById('revColor').value = appData.rev.color; document.getElementById('revName').value = appData.rev.name; document.getElementById('revCount').value = appData.rev.count;
        document.getElementById('randomPlantaoQty').value = appData.randomPlantaoQty;

        const pListItapema = [...new Set([...ensureArray(appData.teamA), ...ensureArray(appData.teamB)])].sort();
        const pListNavegantes = [...new Set([...ensureArray(appData.teamNavegantes)])].sort();
        const pListPlantao = [...new Set([...ensureArray(appData.teamNavegantes), ...ensureArray(appData.plantaoTeam)])].sort(); 
        
        document.getElementById('vacPersonSelectItapema').innerHTML = pListItapema.map(n => `<option value="${n}">${n}</option>`).join('');
        document.getElementById('vacPersonSelectNavegantes').innerHTML = pListNavegantes.map(n => `<option value="${n}">${n}</option>`).join('');
        
        document.getElementById('plantaoPersonSelect').innerHTML = pListPlantao.map(n => `<option value="${n}">${n}</option>`).join('');

        document.getElementById('holiday-list').innerHTML = ensureArray(appData.holidays).sort().map((h, i) => `<div class="input-row"><span>${h}</span><button class="btn-danger" onclick="appData.holidays.splice(${i},1); renderSettings(); renderSchedules(); saveToDB()">×</button></div>`).join('');
        
        document.getElementById('vacationItapema-list').innerHTML = ensureArray(appData.vacationsItapema).map((v, i) => `<div class="input-row" style="font-size:0.7rem;"><span>${v.person}</span><button class="btn-danger" onclick="removeVacation('Itapema', ${i})">×</button></div>`).join('');
        document.getElementById('vacationNavegantes-list').innerHTML = ensureArray(appData.vacationsNavegantes).map((v, i) => `<div class="input-row" style="font-size:0.7rem;"><span>${v.person}</span><button class="btn-danger" onclick="removeVacation('Navegantes', ${i})">×</button></div>`).join('');
        
        document.getElementById('plantao-manual-list').innerHTML = ensureArray(appData.plantao).map((p, i) => `<div class="input-row" style="font-size:0.7rem;"><span>${p.person} (${p.date})</span><button class="btn-danger" onclick="appData.plantao.splice(${i},1); renderSettings(); renderSchedules(); saveToDB()">×</button></div>`).join('');
    }

    function addMember(k) { if(currentUserRole==='admin') { appData[k].push("Novo"); renderSettings(); renderSchedules(); saveToDB(); } }
    
    function addRole(unit) { 
        if(currentUserRole==='admin') { 
            appData['roles'+unit].push({id:'r'+Date.now(), name:'Nova Função', count:1, color:'#888'}); 
            renderSettings(); renderSchedules(); saveToDB(); 
        } 
    }
    function removeRole(unit, index) {
        if(currentUserRole==='admin') { appData['roles'+unit].splice(index, 1); renderSettings(); renderSchedules(); saveToDB(); }
    }

    function updateRevConfig() { if(currentUserRole==='admin') { appData.rev.color = document.getElementById('revColor').value; appData.rev.name = document.getElementById('revName').value; appData.rev.count = document.getElementById('revCount').value; renderSettings(); renderSchedules(); saveToDB(); } }
    function addHoliday() { if(currentUserRole==='admin') { const d = document.getElementById('holidayDate').value; if(d) { appData.holidays.push(d); renderSettings(); renderSchedules(); saveToDB(); } } }
    function addPlantao() { if(currentUserRole==='admin') { const p = document.getElementById('plantaoPersonSelect').value; const d = document.getElementById('plantaoDate').value; if(d) { appData.plantao.push({ person: p, date: d }); renderSettings(); renderSchedules(); saveToDB(); } } }
    
    function addVacation(unit) { 
        if(currentUserRole==='admin') { 
            const p = document.getElementById('vacPersonSelect'+unit).value; 
            const s = document.getElementById('vacStart'+unit).value; 
            const e = document.getElementById('vacEnd'+unit).value; 
            if(s && e) { 
                appData['vacations'+unit].push({ person: p, start: s, end: e }); 
                renderSettings(); renderSchedules(); saveToDB(); 
            } 
        } 
    }
    function removeVacation(unit, index) {
        if(currentUserRole==='admin') { appData['vacations'+unit].splice(index, 1); renderSettings(); renderSchedules(); saveToDB(); }
    }

    function renderLegends() {
        let legItapema = ensureArray(appData.rolesItapema).map(r => `<div style="font-size:0.7rem;"><span style="color:${r.color}">●</span> ${r.name}</div>`).join('');
        legItapema += `<div style="font-size:0.7rem;"><span style="color:${appData.rev.color}">●</span> ${appData.rev.name}</div>`;
        legItapema += `<div style="font-size:0.7rem;"><span style="color:#8b5cf6">●</span> Navegantes</div>`;
        document.getElementById('legendContainer-itapema').innerHTML = legItapema;

        let legNavegantes = ensureArray(appData.rolesNavegantes).map(r => `<div style="font-size:0.7rem;"><span style="color:${r.color}">●</span> ${r.name}</div>`).join('');
        legNavegantes += `<div style="font-size:0.7rem;"><span style="color:var(--plantao-special)">●</span> Plantão</div>`;
        document.getElementById('legendContainer-navegantes').innerHTML = legNavegantes;
    }

    function setupMonthSelect() {
        const s = document.getElementById('monthSelect');
        ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"].forEach((m,i) => {
            let o = document.createElement('option'); o.value = i; o.innerText = m + " 2026";
            if(i===1) o.selected = true; s.appendChild(o);
        });
    }

    function switchTab(id, el) {
        document.querySelectorAll('.view-section').forEach(v => v.classList.remove('active'));
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        document.getElementById(id).classList.add('active'); el.classList.add('active');
        
        if (id === 'calendar-itapema' || id === 'calendar-navegantes') {
            document.getElementById('calendar-actions').style.display = 'flex';
        } else {
            document.getElementById('calendar-actions').style.display = 'none';
        }

        if(id === 'settings') renderSettings();
        if(id === 'logs') renderLogs(); 
        if(id === 'users-manage') renderCustomUsers();
    }

    window.onload = () => { setupMonthSelect(); };