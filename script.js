(function(){
  "use strict";

  window.versaoSanun = '3.0';

  var reiniciadoresTela = {};

  function registrarReinicioTela(telaId, funcao){
    reiniciadoresTela[telaId] = funcao;
  }

  function embaralharFilhos(recipiente){
    var filhos = Array.prototype.slice.call(recipiente.children);
    for(var i = filhos.length - 1; i > 0; i--){
      var k = Math.floor(Math.random() * (i + 1));
      var troca = filhos[i]; filhos[i] = filhos[k]; filhos[k] = troca;
    }
    filhos.forEach(function(filho){ recipiente.appendChild(filho); });
  }

  function buscarImagemWiki(spec, sucesso, falha){
    if(/^https?:\/\//i.test(spec)){ sucesso({ src: spec, pagina: '', externa: true }); return; }
    var pos = spec.indexOf(':');
    var lingua = spec.slice(0, pos);
    var titulo = spec.slice(pos + 1);
    try{ titulo = decodeURIComponent(titulo); } catch(erro){}
    var chave = 'sanunWiki:' + spec;
    try{
      var salvo = sessionStorage.getItem(chave);
      if(salvo){ sucesso(JSON.parse(salvo)); return; }
    } catch(erro){}
    var url = 'https://' + lingua + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(titulo) + '?redirect=true';
    fetch(url)
      .then(function(r){ if(!r.ok){ throw new Error('http ' + r.status); } return r.json(); })
      .then(function(d){
        var original = d.originalimage, mini = d.thumbnail, src = null;
        if(original && original.source){
          if(original.width && original.width <= 1100){ src = original.source; }
          else if(mini && mini.source && /\/\d+px-/.test(mini.source)){ src = mini.source.replace(/\/\d+px-/, '/800px-'); }
          else { src = mini && mini.source ? mini.source : original.source; }
        } else if(mini && mini.source){ src = mini.source; }
        if(!src){ throw new Error('sem imagem'); }
        var info = { src: src, pagina: (d.content_urls && d.content_urls.desktop && d.content_urls.desktop.page) || '' };
        try{ sessionStorage.setItem(chave, JSON.stringify(info)); } catch(erro){}
        sucesso(info);
      })
      .catch(function(){ falha(); });
  }

  function preencherFigura(fig){
    if(!fig || fig.getAttribute('data-carregada') === '1') return;
    var spec = fig.getAttribute('data-wiki');
    if(!spec) return;
    fig.setAttribute('data-carregada', '1');
    fig._token = (fig._token || 0) + 1;
    var token = fig._token;
    var opcoes = spec.split('|');
    (function tentar(i){
      if(token !== fig._token) return;
      if(i >= opcoes.length){ fig.hidden = true; return; }
      buscarImagemWiki(opcoes[i], function(info){
        var img = new Image();
        img.onload = function(){
          if(token !== fig._token) return;
          fig.innerHTML = '';
          img.alt = fig.getAttribute('data-alt') || '';
          img.decoding = 'async';
          fig.appendChild(img);
          var legenda = document.createElement('figcaption');
          legenda.appendChild(document.createTextNode(info.externa ? 'Imagem ilustrativa do exercício' : 'Imagem: Wikimedia Commons / Wikipédia'));
          if(info.pagina){
            legenda.appendChild(document.createTextNode(' · '));
            var link = document.createElement('a');
            link.href = info.pagina; link.target = '_blank'; link.rel = 'noopener';
            link.textContent = 'ver origem e licença';
            legenda.appendChild(link);
          }
          fig.appendChild(legenda);
          fig.hidden = false;
        };
        img.onerror = function(){ tentar(i + 1); };
        img.src = info.src;
      }, function(){ tentar(i + 1); });
    })(0);
  }

  function definirFigura(fig, spec, alt){
    if(!fig) return;
    fig.hidden = true;
    fig.innerHTML = '';
    fig.removeAttribute('data-carregada');
    if(!spec){ fig.removeAttribute('data-wiki'); return; }
    fig.setAttribute('data-wiki', spec);
    fig.setAttribute('data-alt', alt || '');
    preencherFigura(fig);
  }

  function carregarFigurasDaTela(tela){
    tela.querySelectorAll('figure[data-wiki]').forEach(preencherFigura);
  }

  function criarParagrafos(recipiente, textos){
    recipiente.innerHTML = '';
    (textos || []).forEach(function(t){
      var p = document.createElement('p');
      p.className = 'historia-texto';
      p.textContent = t;
      recipiente.appendChild(p);
    });
  }

  function preencherLista(recipiente, itens){
    recipiente.innerHTML = '';
    (itens || []).forEach(function(t){
      var li = document.createElement('li');
      li.textContent = t;
      recipiente.appendChild(li);
    });
  }

  var historico = [];
  var futuro = [];
  var botaoVoltarGlobal = document.getElementById('botaoVoltarGlobal');
  var botaoAvancarGlobal = document.getElementById('botaoAvancarGlobal');

  var progressoPadrao = {
    casos: {},
    conteudos: {
      video: { iniciado: false, concluido: false },
      corpo: { partes: [] },
      alimentacao: { grupos: [] },
      saudeMental: { visitado: false, respiracoes: 0 },
      exercicios: { visitado: false, alongamentos: 0, calistenia: 0 }
    },
    primeiraVisita: new Date().toISOString()
  };

  var progressoCache = null;

  function obterProgresso(){
    if(progressoCache) return progressoCache;
    try{
      var salvo = localStorage.getItem('sanunProgresso');
      if(salvo){ progressoCache = JSON.parse(salvo); return progressoCache; }
    } catch(erro){}
    progressoCache = JSON.parse(JSON.stringify(progressoPadrao));
    return progressoCache;
  }

  function salvarProgresso(dados){
    dados.ultimaVisita = new Date().toISOString();
    progressoCache = dados;
    try{ localStorage.setItem('sanunProgresso', JSON.stringify(dados)); } catch(erro){}
  }

  function obterCaso(dados, casoId){
    if(!dados.casos[casoId]){
      dados.casos[casoId] = { vezesIniciado: 0, erros: 0, listaErros: [], completo: false, vezesCompletado: 0 };
    }
    return dados.casos[casoId];
  }

  function registrarInicioCaso(casoId){
    var dados = obterProgresso();
    obterCaso(dados, casoId).vezesIniciado++;
    salvarProgresso(dados);
  }

  function registrarErroCaso(casoId, descricao){
    var dados = obterProgresso();
    var caso = obterCaso(dados, casoId);
    caso.erros++;
    caso.listaErros.push(descricao);
    if(caso.listaErros.length > 12){ caso.listaErros = caso.listaErros.slice(-12); }
    salvarProgresso(dados);
  }

  function registrarCasoCompleto(casoId){
    var dados = obterProgresso();
    var caso = obterCaso(dados, casoId);
    caso.completo = true;
    caso.vezesCompletado++;
    salvarProgresso(dados);
  }

  function registrarConteudo(categoria, chave){
    var dados = obterProgresso();
    if(!dados.conteudos) dados.conteudos = JSON.parse(JSON.stringify(progressoPadrao.conteudos));
    if(categoria === 'videoIniciado'){ dados.conteudos.video.iniciado = true; }
    else if(categoria === 'videoConcluido'){ dados.conteudos.video.concluido = true; }
    else if(categoria === 'corpo'){ if(dados.conteudos.corpo.partes.indexOf(chave) === -1){ dados.conteudos.corpo.partes.push(chave); } }
    else if(categoria === 'alimentacao'){ if(dados.conteudos.alimentacao.grupos.indexOf(chave) === -1){ dados.conteudos.alimentacao.grupos.push(chave); } }
    else if(categoria === 'saudeMentalVisita'){ dados.conteudos.saudeMental.visitado = true; }
    else if(categoria === 'respiracao'){ dados.conteudos.saudeMental.respiracoes++; }
    else if(categoria === 'exerciciosVisita'){ dados.conteudos.exercicios.visitado = true; }
    else if(categoria === 'alongamento'){ dados.conteudos.exercicios.alongamentos++; }
    else if(categoria === 'calistenia'){ dados.conteudos.exercicios.calistenia++; }
    salvarProgresso(dados);
  }

  function zerarProgresso(){
    progressoCache = JSON.parse(JSON.stringify(progressoPadrao));
    try{ localStorage.removeItem('sanunProgresso'); } catch(erro){}
  }

  function registrarVisitaTela(id){
    if(id === 'tela-saude-mental'){ registrarConteudo('saudeMentalVisita'); }
    else if(id === 'tela-exercicios'){ registrarConteudo('exerciciosVisita'); }
    else if(id === 'tela-progresso'){ renderizarProgresso(); }
    else if(id === 'tela-casos'){ atualizarGradeCasos(); }
    else if(id === 'tela-video'){ prepararVideo(); }
  }

  function atualizarBotaoVoltar(){
    botaoVoltarGlobal.style.display = historico.length > 0 ? 'flex' : 'none';
    botaoAvancarGlobal.style.display = futuro.length > 0 ? 'flex' : 'none';
  }

  function ativarTela(id){
    document.querySelectorAll('.tela').forEach(function(s){ s.classList.remove('ativa'); });
    var alvo = document.getElementById(id);
    if(alvo){
      alvo.classList.add('ativa');
      carregarFigurasDaTela(alvo);
      if(reiniciadoresTela[id]){ reiniciadoresTela[id](); }
      if(id !== 'tela-video'){ pausarVideo(); }
      window.scrollTo({top:0, behavior:'instant' in window ? 'instant' : 'auto'});
      var h = alvo.querySelector('h1, h2');
      if(h){ h.setAttribute('tabindex','-1'); h.focus({preventScroll:true}); }
    }
  }

  function mostrarTela(id){
    var atual = document.querySelector('.tela.ativa');
    if(atual && atual.id !== id){
      historico.push(atual.id);
      futuro = [];
    }
    ativarTela(id);
    atualizarBotaoVoltar();
    registrarVisitaTela(id);
  }

  function voltarTela(){
    if(historico.length === 0) return;
    var atual = document.querySelector('.tela.ativa');
    if(atual){ futuro.push(atual.id); }
    var anterior = historico.pop();
    ativarTela(anterior);
    atualizarBotaoVoltar();
    registrarVisitaTela(anterior);
  }

  function avancarTela(){
    if(futuro.length === 0) return;
    var atual = document.querySelector('.tela.ativa');
    if(atual){ historico.push(atual.id); }
    var proxima = futuro.pop();
    ativarTela(proxima);
    atualizarBotaoVoltar();
    registrarVisitaTela(proxima);
  }

  botaoVoltarGlobal.addEventListener('click', voltarTela);
  botaoAvancarGlobal.addEventListener('click', avancarTela);

  document.querySelectorAll('[data-ir]').forEach(function(el){
    el.addEventListener('click', function(){
      var nome = el.getAttribute('data-nome');
      if(nome){ document.getElementById('tituloConstrucao').textContent = nome; }
      var casoInicial = el.getAttribute('data-caso');
      if(casoInicial){ registrarInicioCaso(casoInicial); }
      mostrarTela(el.getAttribute('data-ir'));
    });
  });

  document.getElementById('botaoIniciar').addEventListener('click', function(){ mostrarTela('tela-casos'); });

  var janela = document.getElementById('janelaSobre');
  document.getElementById('botaoSobre').addEventListener('click', function(){ janela.classList.add('visivel'); });
  document.getElementById('botaoFecharSobre').addEventListener('click', function(){ janela.classList.remove('visivel'); });
  janela.addEventListener('click', function(e){ if(e.target === janela) janela.classList.remove('visivel'); });

  var retornoRemedio = document.getElementById('retornoRemedio');
  document.querySelectorAll('#prateleiraRemedio .item-prateleira').forEach(function(botao){
    botao.addEventListener('click', function(){
      var correta = botao.getAttribute('data-correta') === 'true';
      var dica = botao.getAttribute('data-dica');
      retornoRemedio.textContent = dica;
      retornoRemedio.classList.remove('certo','errado');
      retornoRemedio.classList.add('visivel', correta ? 'certo' : 'errado');
      if(correta){
        botao.classList.add('pulso-certo');
        document.querySelectorAll('#prateleiraRemedio .item-prateleira').forEach(function(b){ b.disabled = true; });
        setTimeout(function(){ mostrarTela('tela-jogo-faixa'); }, 1100);
      } else {
        registrarErroCaso('queimadura', dica);
        botao.classList.remove('tremer-errado');
        void botao.offsetWidth;
        botao.classList.add('tremer-errado');
      }
    });
  });

  function reiniciarJogoRemedio(){
    retornoRemedio.classList.remove('visivel', 'certo', 'errado');
    document.querySelectorAll('#prateleiraRemedio .item-prateleira').forEach(function(b){
      b.disabled = false;
      b.classList.remove('pulso-certo', 'tremer-errado');
    });
    embaralharFilhos(document.getElementById('prateleiraRemedio'));
  }

  function tornarArrastavel(elementoPeca, elementoAlvo, aoSoltar, opcoes){
    opcoes = opcoes || {};
    var paiOriginal = elementoPeca.parentNode;
    var irmaoSeguinteOriginal = elementoPeca.nextSibling;
    var arrastando = false;
    var deslocamentoX = 0, deslocamentoY = 0;

    elementoPeca.removeAttribute('draggable');
    elementoPeca.style.touchAction = 'none';
    elementoPeca.style.cursor = 'grab';

    function devolverBandeja(esconder){
      elementoPeca.style.position = '';
      elementoPeca.style.left = '';
      elementoPeca.style.top = '';
      elementoPeca.style.width = '';
      elementoPeca.style.height = '';
      elementoPeca.style.zIndex = '';
      elementoPeca.style.display = esconder ? 'none' : '';
      elementoPeca.style.cursor = 'grab';
      if(elementoPeca.parentNode !== paiOriginal){
        if(irmaoSeguinteOriginal && irmaoSeguinteOriginal.parentNode === paiOriginal){
          paiOriginal.insertBefore(elementoPeca, irmaoSeguinteOriginal);
        } else {
          paiOriginal.appendChild(elementoPeca);
        }
      }
    }

    elementoPeca.addEventListener('pointerdown', function(e){
      if(elementoPeca.style.display === 'none') return;
      arrastando = true;
      elementoPeca.setPointerCapture(e.pointerId);
      elementoPeca.style.cursor = 'grabbing';
      var rect = elementoPeca.getBoundingClientRect();
      deslocamentoX = e.clientX - rect.left;
      deslocamentoY = e.clientY - rect.top;
      elementoPeca.style.position = 'fixed';
      elementoPeca.style.left = rect.left + 'px';
      elementoPeca.style.top = rect.top + 'px';
      elementoPeca.style.width = rect.width + 'px';
      elementoPeca.style.height = rect.height + 'px';
      elementoPeca.style.zIndex = '999';
      document.body.appendChild(elementoPeca);
      e.preventDefault();
    });

    elementoPeca.addEventListener('pointermove', function(e){
      if(!arrastando) return;
      elementoPeca.style.left = (e.clientX - deslocamentoX) + 'px';
      elementoPeca.style.top = (e.clientY - deslocamentoY) + 'px';
    });

    function finalizarArrasto(){
      if(!arrastando) return;
      arrastando = false;
      var retanguloAlvo = elementoAlvo.getBoundingClientRect();
      var retanguloPeca = elementoPeca.getBoundingClientRect();
      var sobrepoe = !(retanguloPeca.right < retanguloAlvo.left || retanguloPeca.left > retanguloAlvo.right ||
                        retanguloPeca.bottom < retanguloAlvo.top || retanguloPeca.top > retanguloAlvo.bottom);
      if(sobrepoe){
        aoSoltar();
        devolverBandeja(opcoes.esconderAoSoltar !== false);
      } else {
        devolverBandeja(false);
      }
    }
    elementoPeca.addEventListener('pointerup', finalizarArrasto);
    elementoPeca.addEventListener('pointercancel', finalizarArrasto);

    return { reiniciar: function(){ devolverBandeja(false); } };
  }

  var cobertura = 0;
  var maximoSoltas = 3;
  var camadaFaixa = document.getElementById('camadaFaixa');
  var preenchimentoCobertura = document.getElementById('preenchimentoCobertura');
  var rotuloCobertura = document.getElementById('rotuloCobertura');
  var botaoConcluir = document.getElementById('botaoConcluirFaixa');
  var tira = document.getElementById('tiraFaixa');
  var svgBraco = document.getElementById('svgBraco');

  function reiniciarJogoFaixa(){
    cobertura = 0;
    camadaFaixa.innerHTML = '';
    preenchimentoCobertura.style.width = '0%';
    rotuloCobertura.textContent = 'Cobertura: 0%';
    botaoConcluir.disabled = true;
    arrastoFaixa.reiniciar();
  }

  function adicionarPecaFaixa(contadorSolta){
    var posicoesX = [110, 150, 190];
    var x = posicoesX[contadorSolta % posicoesX.length];
    var rotacoes = [-8, 4, -4];
    var svgns = "http://www.w3.org/2000/svg";
    var rect = document.createElementNS(svgns, "rect");
    rect.setAttribute("x", x - 26);
    rect.setAttribute("y", 60);
    rect.setAttribute("width", 52);
    rect.setAttribute("height", 50);
    rect.setAttribute("rx", 10);
    rect.setAttribute("fill", "#ffffff");
    rect.setAttribute("stroke", "#2EC4B6");
    rect.setAttribute("stroke-width", "2.5");
    rect.setAttribute("opacity", "0.94");
    rect.setAttribute("transform", "rotate(" + rotacoes[contadorSolta % rotacoes.length] + " " + x + " 85)");
    camadaFaixa.appendChild(rect);
  }

  function registrarFaixa(){
    if(cobertura >= maximoSoltas) return;
    adicionarPecaFaixa(cobertura);
    cobertura++;
    var pct = Math.round((cobertura / maximoSoltas) * 100);
    preenchimentoCobertura.style.width = pct + '%';
    rotuloCobertura.textContent = 'Cobertura: ' + pct + '%';
    if(cobertura >= maximoSoltas){
      botaoConcluir.disabled = false;
      rotuloCobertura.textContent = 'Cobertura completa! Miguel já está protegido.';
    }
  }

  var arrastoFaixa = tornarArrastavel(tira, svgBraco, registrarFaixa, { esconderAoSoltar: false });

  document.getElementById('botaoConcluirFaixa').addEventListener('click', function(){
    registrarCasoCompleto('queimadura');
    mostrarTela('tela-final-queimadura');
  });

  document.getElementById('botaoJogarNovamenteQueimadura').addEventListener('click', function(){
    reiniciarJogoFaixa();
    document.querySelectorAll('#prateleiraRemedio .item-prateleira').forEach(function(b){ b.disabled = false; b.classList.remove('pulso-certo'); });
    retornoRemedio.classList.remove('visivel');
    mostrarTela('tela-historia-queimadura');
  });

  function iniciarJogoOrdem(cfg){
    var passoAtual = 0;
    var prateleira = document.getElementById(cfg.prateleiraId);
    var retorno = document.getElementById(cfg.retornoId);
    var trilha = document.getElementById(cfg.trilhaId);

    function desenharTrilha(){
      trilha.innerHTML = '';
      for(var i = 0; i < cfg.ordemCorreta.length; i++){
        var ponto = document.createElement('span');
        ponto.className = 'ponto-sequencia' + (i < passoAtual ? ' preenchido' : '');
        trilha.appendChild(ponto);
      }
    }
    desenharTrilha();

    prateleira.querySelectorAll('.item-prateleira').forEach(function(botao){
      botao.addEventListener('click', function(){
        if(botao.disabled) return;
        var passo = botao.getAttribute('data-passo');
        var dica = botao.getAttribute('data-dica');
        var estaCorretoAgora = (passo === cfg.ordemCorreta[passoAtual]);
        retorno.textContent = dica;
        retorno.classList.remove('certo','errado');
        retorno.classList.add('visivel', estaCorretoAgora ? 'certo' : 'errado');
        if(estaCorretoAgora){
          botao.disabled = true;
          botao.classList.add('pulso-certo');
          passoAtual++;
          desenharTrilha();
          if(passoAtual >= cfg.ordemCorreta.length){
            if(cfg.casoId){ registrarCasoCompleto(cfg.casoId); }
            setTimeout(function(){ mostrarTela(cfg.proximaTela); }, 1100);
          }
        } else {
          if(cfg.casoId){ registrarErroCaso(cfg.casoId, dica); }
          botao.classList.remove('tremer-errado');
          void botao.offsetWidth;
          botao.classList.add('tremer-errado');
        }
      });
    });

    function reiniciar(){
      embaralharFilhos(prateleira);
      passoAtual = 0;
      desenharTrilha();
      retorno.classList.remove('visivel');
      prateleira.querySelectorAll('.item-prateleira').forEach(function(b){ b.disabled = false; b.classList.remove('pulso-certo'); });
    }

    if(cfg.botaoRepetirId){
      document.getElementById(cfg.botaoRepetirId).addEventListener('click', function(){
        reiniciar();
        mostrarTela(cfg.telaHistoria);
      });
    }
    registrarReinicioTela(prateleira.closest('.tela').id, reiniciar);
    return { reiniciar: reiniciar };
  }

  function iniciarJogoBandeja(cfg){
    var escolhidos = 0;
    var prateleira = document.getElementById(cfg.prateleiraId);
    var retorno = document.getElementById(cfg.retornoId);
    var preenchimento = document.getElementById(cfg.preenchimentoId);
    var rotulo = document.getElementById(cfg.rotuloId);
    var botaoConfirmar = document.getElementById(cfg.botaoConfirmarId);

    prateleira.querySelectorAll('.item-prateleira').forEach(function(botao){
      botao.addEventListener('click', function(){
        if(botao.disabled) return;
        var correta = botao.getAttribute('data-correta') === 'true';
        var dica = botao.getAttribute('data-dica');
        retorno.textContent = dica;
        retorno.classList.remove('certo','errado');
        retorno.classList.add('visivel', correta ? 'certo' : 'errado');
        if(correta){
          botao.disabled = true;
          botao.classList.add('pulso-certo');
          escolhidos++;
          var pct = Math.round((escolhidos / cfg.totalCorreto) * 100);
          preenchimento.style.width = pct + '%';
          rotulo.textContent = escolhidos + ' de ' + cfg.totalCorreto + ' cuidados escolhidos';
          if(escolhidos >= cfg.totalCorreto){
            botaoConfirmar.disabled = false;
            rotulo.textContent = cfg.rotuloCompleto;
            if(cfg.casoId){ registrarCasoCompleto(cfg.casoId); }
          }
        } else {
          if(cfg.casoId){ registrarErroCaso(cfg.casoId, dica); }
          botao.classList.remove('tremer-errado');
          void botao.offsetWidth;
          botao.classList.add('tremer-errado');
        }
      });
    });

    function reiniciar(){
      embaralharFilhos(prateleira);
      escolhidos = 0;
      preenchimento.style.width = '0%';
      rotulo.textContent = '0 de ' + cfg.totalCorreto + ' cuidados escolhidos';
      botaoConfirmar.disabled = true;
      retorno.classList.remove('visivel');
      prateleira.querySelectorAll('.item-prateleira').forEach(function(b){ b.disabled = false; b.classList.remove('pulso-certo'); });
    }

    botaoConfirmar.addEventListener('click', function(){ mostrarTela(cfg.proximaTela); });

    if(cfg.botaoRepetirId){
      document.getElementById(cfg.botaoRepetirId).addEventListener('click', function(){
        reiniciar();
        mostrarTela(cfg.telaHistoria);
      });
    }
    registrarReinicioTela(prateleira.closest('.tela').id, reiniciar);
    return { reiniciar: reiniciar };
  }

  iniciarJogoOrdem({
    prateleiraId: 'prateleiraCorte', retornoId: 'retornoCorte', trilhaId: 'trilhaSequenciaCorte',
    ordemCorreta: ['maos', 'ferimento', 'antisseptico', 'bandaid'],
    casoId: 'corte',
    proximaTela: 'tela-final-corte', telaHistoria: 'tela-historia-corte',
    botaoRepetirId: 'botaoJogarNovamenteCorte'
  });

  iniciarJogoBandeja({
    prateleiraId: 'prateleiraFebre', retornoId: 'retornoFebre', preenchimentoId: 'preenchimentoFebre', rotuloId: 'rotuloFebre',
    botaoConfirmarId: 'botaoEntregarFebre', totalCorreto: 4, casoId: 'febre',
    rotuloCompleto: 'Bandeja completa! Pronta para Sofia.',
    proximaTela: 'tela-final-febre', telaHistoria: 'tela-historia-febre',
    botaoRepetirId: 'botaoJogarNovamenteFebre'
  });

  iniciarJogoOrdem({
    prateleiraId: 'prateleiraEngasgo', retornoId: 'retornoEngasgo', trilhaId: 'trilhaSequenciaEngasgo',
    ordemCorreta: ['perguntar', 'tapas', 'compressoes', 'ajuda'],
    casoId: 'engasgo',
    proximaTela: 'tela-final-engasgo', telaHistoria: 'tela-historia-engasgo',
    botaoRepetirId: 'botaoJogarNovamenteEngasgo'
  });

  iniciarJogoBandeja({
    prateleiraId: 'prateleiraConvulsao', retornoId: 'retornoConvulsao', preenchimentoId: 'preenchimentoConvulsao', rotuloId: 'rotuloConvulsao',
    botaoConfirmarId: 'botaoEntregarConvulsao', totalCorreto: 4, casoId: 'convulsao',
    rotuloCompleto: 'Cuidados aplicados! Dona Marta está protegida.',
    proximaTela: 'tela-final-convulsao', telaHistoria: 'tela-historia-convulsao',
    botaoRepetirId: 'botaoJogarNovamenteConvulsao'
  });

  iniciarJogoOrdem({
    prateleiraId: 'prateleiraDesmaio', retornoId: 'retornoDesmaio', trilhaId: 'trilhaSequenciaDesmaio',
    ordemCorreta: ['deitar', 'pernas', 'roupas', 'respiracao'],
    casoId: 'desmaio',
    proximaTela: 'tela-final-desmaio', telaHistoria: 'tela-historia-desmaio',
    botaoRepetirId: 'botaoJogarNovamenteDesmaio'
  });

  function iniciarJogoPressao(cfg){
    var botao = document.getElementById(cfg.idBotao);
    var anelPreenchimento = document.getElementById(cfg.anelPreenchimentoId);
    var situacao = document.getElementById(cfg.idSituacao);
    var r = 86;
    var circunferencia = 2 * Math.PI * r;
    var duracao = cfg.duracaoMs || 7000;
    var progresso = 0;
    var pressionando = false;
    var ultimoTempo = null;

    anelPreenchimento.style.strokeDasharray = circunferencia;

    function definirAnel(pct){
      anelPreenchimento.style.strokeDashoffset = circunferencia * (1 - pct);
    }
    definirAnel(0);

    function avancar(ts){
      if(!pressionando) return;
      if(ultimoTempo == null) ultimoTempo = ts;
      var delta = ts - ultimoTempo;
      ultimoTempo = ts;
      progresso = Math.min(duracao, progresso + delta);
      var pct = progresso / duracao;
      definirAnel(pct);
      situacao.textContent = 'Mantendo pressão... ' + Math.round(pct * 100) + '%';
      if(progresso >= duracao){
        pressionando = false;
        botao.disabled = true;
        situacao.textContent = cfg.textoCompleto;
        setTimeout(function(){ mostrarTela(cfg.proximaTela); }, 1100);
        return;
      }
      requestAnimationFrame(avancar);
    }

    function iniciarPressao(e){
      e.preventDefault();
      if(botao.disabled) return;
      pressionando = true;
      ultimoTempo = null;
      requestAnimationFrame(avancar);
    }
    function pararPressao(){
      if(!pressionando) return;
      pressionando = false;
      if(progresso < duracao){
        situacao.textContent = cfg.textoSoltar;
        if(cfg.casoId){ registrarErroCaso(cfg.casoId, cfg.textoSoltar); }
      }
    }

    botao.addEventListener('pointerdown', iniciarPressao);
    botao.addEventListener('pointerup', pararPressao);
    botao.addEventListener('pointerleave', pararPressao);
    botao.addEventListener('pointercancel', pararPressao);

    function reiniciar(){
      progresso = 0; pressionando = false; ultimoTempo = null;
      definirAnel(0);
      situacao.textContent = cfg.textoInicial;
      botao.disabled = false;
    }
    reiniciar();
    registrarReinicioTela(botao.closest('.tela').id, reiniciar);
    return { reiniciar: reiniciar };
  }

  function iniciarJogoDecisao(cfg){
    var passos = cfg.passoIds.map(function(id){ return document.getElementById(id); });
    var retorno = document.getElementById(cfg.retornoId);
    var atual = 0;

    function mostrarPasso(i){
      passos.forEach(function(s, indice){ s.style.display = (indice === i) ? 'block' : 'none'; });
    }

    passos.forEach(function(elementoPasso, indice){
      elementoPasso.querySelectorAll('.opcao-decisao').forEach(function(botao){
        botao.addEventListener('click', function(){
          if(indice !== atual || botao.disabled) return;
          var correta = botao.getAttribute('data-correta') === 'true';
          var dica = botao.getAttribute('data-dica');
          retorno.textContent = dica;
          retorno.classList.remove('certo','errado');
          retorno.classList.add('visivel', correta ? 'certo' : 'errado');
          if(correta){
            elementoPasso.querySelectorAll('.opcao-decisao').forEach(function(b){ b.disabled = true; });
            botao.classList.add('pulso-certo');
            atual++;
            if(atual >= passos.length){
              if(cfg.casoId){ registrarCasoCompleto(cfg.casoId); }
              setTimeout(function(){ mostrarTela(cfg.proximaTela); }, 1100);
            } else {
              setTimeout(function(){ mostrarPasso(atual); retorno.classList.remove('visivel'); }, 900);
            }
          } else {
            if(cfg.casoId){ registrarErroCaso(cfg.casoId, dica); }
            botao.classList.remove('tremer-errado');
            void botao.offsetWidth;
            botao.classList.add('tremer-errado');
          }
        });
      });
    });

    function reiniciar(){
      atual = 0;
      mostrarPasso(0);
      retorno.classList.remove('visivel');
      passos.forEach(function(s){
        s.querySelectorAll('.opcao-decisao').forEach(function(b){ b.disabled = false; b.classList.remove('pulso-certo'); });
      });
    }
    mostrarPasso(0);
    registrarReinicioTela(passos[0].closest('.tela').id, reiniciar);
    return { reiniciar: reiniciar };
  }

  function iniciarJogoPares(cfg){
    var recipiente = document.getElementById(cfg.recipienteId);
    var retorno = document.getElementById(cfg.retornoId);
    var cartasEsquerda = recipiente.querySelectorAll('.pares-coluna.esquerda .cartao-par');
    var cartasDireita = recipiente.querySelectorAll('.pares-coluna.direita .cartao-par');
    var selecionadoEsquerda = null;
    var pareados = 0;

    cartasEsquerda.forEach(function(carta){
      carta.addEventListener('click', function(){
        if(carta.disabled) return;
        cartasEsquerda.forEach(function(c){ c.classList.remove('selecionado'); });
        carta.classList.add('selecionado');
        selecionadoEsquerda = carta;
      });
    });

    cartasDireita.forEach(function(carta){
      carta.addEventListener('click', function(){
        if(carta.disabled || !selecionadoEsquerda) return;
        var ehPar = selecionadoEsquerda.getAttribute('data-par') === carta.getAttribute('data-par');
        if(ehPar){
          retorno.textContent = selecionadoEsquerda.getAttribute('data-dica');
          retorno.classList.remove('errado');
          retorno.classList.add('visivel','certo');
          selecionadoEsquerda.classList.remove('selecionado');
          selecionadoEsquerda.classList.add('pulso-certo');
          carta.classList.add('pulso-certo');
          selecionadoEsquerda.disabled = true;
          carta.disabled = true;
          selecionadoEsquerda = null;
          pareados++;
          if(pareados >= cfg.totalPares){
            if(cfg.casoId && cfg.ultimoPasso){ registrarCasoCompleto(cfg.casoId); }
            setTimeout(function(){ mostrarTela(cfg.proximaTela); }, 1100);
          }
        } else {
          if(cfg.casoId){ registrarErroCaso(cfg.casoId, 'Combinação errada de sinal e cuidado'); }
          retorno.textContent = 'Ainda não é esse par — pense de novo em qual cuidado combina com esse sinal.';
          retorno.classList.remove('certo');
          retorno.classList.add('visivel','errado');
          [carta, selecionadoEsquerda].forEach(function(el){
            el.classList.remove('tremer-errado');
            void el.offsetWidth;
            el.classList.add('tremer-errado');
          });
        }
      });
    });

    function reiniciar(){
      embaralharFilhos(recipiente.querySelector('.pares-coluna.direita'));
      pareados = 0; selecionadoEsquerda = null;
      retorno.classList.remove('visivel');
      cartasEsquerda.forEach(function(c){ c.disabled = false; c.classList.remove('selecionado','pulso-certo','tremer-errado'); });
      cartasDireita.forEach(function(c){ c.disabled = false; c.classList.remove('pulso-certo','tremer-errado'); });
    }

    if(cfg.botaoRepetirId){
      document.getElementById(cfg.botaoRepetirId).addEventListener('click', function(){
        reiniciar();
        mostrarTela(cfg.telaHistoria);
      });
    }
    registrarReinicioTela(recipiente.closest('.tela').id, reiniciar);
    return { reiniciar: reiniciar };
  }

  var jogoPressaoSangramento = iniciarJogoPressao({
    idBotao: 'botaoPressaoSangramento', anelPreenchimentoId: 'anelPreenchimentoPressao', idSituacao: 'situacaoPressaoSangramento',
    duracaoMs: 7000, casoId: 'sangramento',
    textoInicial: 'Toque e segure para começar',
    textoSoltar: 'Não solte! O sangramento continua — segure firme.',
    textoCompleto: 'Sangramento sob controle!',
    proximaTela: 'tela-jogo-sangramento-decisao'
  });
  var jogoDecisaoSangramento = iniciarJogoDecisao({
    passoIds: ['decisaoPasso1Sangramento', 'decisaoPasso2Sangramento'],
    retornoId: 'retornoDecisaoSangramento', casoId: 'sangramento',
    proximaTela: 'tela-final-sangramento'
  });
  document.getElementById('botaoJogarNovamenteSangramento').addEventListener('click', function(){
    jogoPressaoSangramento.reiniciar();
    jogoDecisaoSangramento.reiniciar();
    mostrarTela('tela-historia-sangramento');
  });

  var jogoParesFratura = iniciarJogoPares({
    recipienteId: 'paresFratura', retornoId: 'retornoFratura', totalPares: 4, casoId: 'fratura',
    proximaTela: 'tela-jogo-fratura-tala'
  });

  var svgPerna = document.getElementById('svgPerna');
  var pecaTala = document.getElementById('pecaTala');
  var camadaTala = document.getElementById('camadaTala');
  var instrucaoAlinhar = document.getElementById('instrucaoAlinhar');
  var linhaFaixas = document.getElementById('linhaFaixas');
  var faixaCima = document.getElementById('faixaCima');
  var faixaBaixo = document.getElementById('faixaBaixo');
  var botaoConcluirTala = document.getElementById('botaoConcluirTala');
  var talaColocada = false;
  var faixasAmarradas = 0;

  function colocarTala(){
    if(talaColocada) return;
    talaColocada = true;
    var svgns = "http://www.w3.org/2000/svg";
    var rect = document.createElementNS(svgns, "rect");
    rect.setAttribute("x", 114); rect.setAttribute("y", 26);
    rect.setAttribute("width", 26); rect.setAttribute("height", 140);
    rect.setAttribute("rx", 6); rect.setAttribute("fill", "#e8d7b0");
    rect.setAttribute("stroke", "#a9895a"); rect.setAttribute("stroke-width", "3");
    camadaTala.appendChild(rect);
    instrucaoAlinhar.textContent = 'Agora amarre as duas faixas para prender a tala';
    linhaFaixas.style.display = 'flex';
  }

  var arrastoTala = tornarArrastavel(pecaTala, svgPerna, colocarTala, { esconderAoSoltar: true });

  function amarrarFaixa(botao){
    if(botao.getAttribute('data-amarrada') === 'true') return;
    botao.setAttribute('data-amarrada', 'true');
    botao.disabled = true;
    botao.classList.add('pulso-certo');
    faixasAmarradas++;
    if(faixasAmarradas >= 2){
      botaoConcluirTala.style.display = 'inline-block';
      instrucaoAlinhar.textContent = 'Tala bem presa! Pronta para o transporte.';
    }
  }
  faixaCima.addEventListener('click', function(){ amarrarFaixa(faixaCima); });
  faixaBaixo.addEventListener('click', function(){ amarrarFaixa(faixaBaixo); });
  botaoConcluirTala.addEventListener('click', function(){
    registrarCasoCompleto('fratura');
    mostrarTela('tela-final-fratura');
  });

  function reiniciarJogoTala(){
    talaColocada = false; faixasAmarradas = 0;
    camadaTala.innerHTML = '';
    arrastoTala.reiniciar();
    instrucaoAlinhar.textContent = 'Arraste a tala até a área tracejada, ao lado da perna';
    linhaFaixas.style.display = 'none';
    botaoConcluirTala.style.display = 'none';
    [faixaCima, faixaBaixo].forEach(function(b){
      b.setAttribute('data-amarrada', 'false');
      b.disabled = false;
      b.classList.remove('pulso-certo');
    });
  }

  document.getElementById('botaoJogarNovamenteFratura').addEventListener('click', function(){
    jogoParesFratura.reiniciar();
    reiniciarJogoTala();
    mostrarTela('tela-historia-fratura');
  });

  function iniciarJogoQuiz(cfg){
    var atual = 0;
    var acertos = 0;
    var contador = document.getElementById(cfg.contadorId);
    var frase = document.getElementById(cfg.fraseId);
    var retorno = document.getElementById(cfg.retornoId);
    var botaoVerdadeiro = document.getElementById(cfg.botaoVerdadeiroId);
    var botaoFalso = document.getElementById(cfg.botaoFalsoId);
    var placar = document.getElementById(cfg.placarId);

    function mostrarPergunta(){
      var pergunta = cfg.perguntas[atual];
      contador.textContent = (atual + 1) + ' de ' + cfg.perguntas.length;
      frase.textContent = pergunta.afirmacao;
      retorno.classList.remove('visivel');
      botaoVerdadeiro.disabled = false;
      botaoFalso.disabled = false;
      placar.textContent = '';
    }

    function responder(respostaVerdadeiro){
      if(botaoVerdadeiro.disabled) return;
      var pergunta = cfg.perguntas[atual];
      var correta = respostaVerdadeiro === pergunta.verdadeiro;
      retorno.textContent = pergunta.dica;
      retorno.classList.remove('certo','errado');
      retorno.classList.add('visivel', correta ? 'certo' : 'errado');
      botaoVerdadeiro.disabled = true;
      botaoFalso.disabled = true;
      if(correta){ acertos++; } else if(cfg.casoId){ registrarErroCaso(cfg.casoId, pergunta.dica); }
      setTimeout(function(){
        atual++;
        if(atual >= cfg.perguntas.length){
          placar.textContent = 'Você acertou ' + acertos + ' de ' + cfg.perguntas.length + ' perguntas!';
          setTimeout(function(){ mostrarTela(cfg.proximaTela); }, 1400);
        } else {
          mostrarPergunta();
        }
      }, 1200);
    }

    botaoVerdadeiro.addEventListener('click', function(){ responder(true); });
    botaoFalso.addEventListener('click', function(){ responder(false); });

    function reiniciar(){
      atual = 0; acertos = 0;
      mostrarPergunta();
    }
    mostrarPergunta();
    registrarReinicioTela(frase.closest('.tela').id, reiniciar);
    return { reiniciar: reiniciar };
  }

  var jogoQuizCafeina = iniciarJogoQuiz({
    contadorId: 'quizCafeinaContador', fraseId: 'quizCafeinaFrase', retornoId: 'retornoQuizCafeina',
    botaoVerdadeiroId: 'quizCafeinaVerdadeiro', botaoFalsoId: 'quizCafeinaFalso', placarId: 'quizCafeinaPlacar',
    casoId: 'cafeina', proximaTela: 'tela-jogo-cafeina-decisao',
    perguntas: [
      { afirmacao: 'Tomar café ou energético em excesso pode deixar o coração acelerado.', verdadeiro: true, dica: 'Isso mesmo! A cafeína é estimulante e em excesso acelera os batimentos cardíacos.' },
      { afirmacao: 'Misturar café e energético no mesmo dia não faz nenhuma diferença.', verdadeiro: false, dica: 'Falso! Café e energético somam o efeito estimulante, aumentando o risco de passar mal.' },
      { afirmacao: 'Beber água ajuda enquanto o efeito da cafeína em excesso passa.', verdadeiro: true, dica: 'Verdade! Hidratar-se ajuda o corpo a lidar melhor com o excesso de estimulante.' },
      { afirmacao: 'Tremores e ansiedade podem ser sinais de excesso de cafeína.', verdadeiro: true, dica: 'Isso mesmo! Esses são sinais comuns de que o corpo recebeu estimulante demais.' },
      { afirmacao: 'Sentindo dor no peito, o melhor é esperar passar sozinho.', verdadeiro: false, dica: 'Falso! Dor no peito é sinal de alerta — procure ajuda médica imediatamente.' }
    ]
  });

  var jogoDecisaoCafeina = iniciarJogoDecisao({
    passoIds: ['decisaoPasso1Cafeina', 'decisaoPasso2Cafeina'],
    retornoId: 'retornoDecisaoCafeina', casoId: 'cafeina',
    proximaTela: 'tela-final-cafeina'
  });

  document.getElementById('botaoJogarNovamenteCafeina').addEventListener('click', function(){
    jogoQuizCafeina.reiniciar();
    jogoDecisaoCafeina.reiniciar();
    mostrarTela('tela-historia-cafeina');
  });

  iniciarJogoOrdem({
    prateleiraId: 'prateleiraIntoxicacao', retornoId: 'retornoIntoxicacao', trilhaId: 'trilhaSequenciaIntoxicacao',
    ordemCorreta: ['hidratar', 'repousar', 'alimentos_leves', 'observar_sinais'], casoId: 'intoxicacao',
    proximaTela: 'tela-final-intoxicacao', telaHistoria: 'tela-historia-intoxicacao',
    botaoRepetirId: 'botaoJogarNovamenteIntoxicacao'
  });

  iniciarJogoPares({
    recipienteId: 'paresEnxaqueca', retornoId: 'retornoEnxaqueca', totalPares: 4, casoId: 'enxaqueca', ultimoPasso: true,
    proximaTela: 'tela-final-enxaqueca', telaHistoria: 'tela-historia-enxaqueca',
    botaoRepetirId: 'botaoJogarNovamenteEnxaqueca'
  });

  var marcadorTermometro = document.getElementById('marcadorTermometro');
  var barraTermometro = document.getElementById('barraTermometro');
  var retornoTermometro = document.getElementById('retornoTermometro');
  var posicaoTermometro = 50;
  var arrastandoTermometro = false;

  function atualizarPosicaoTermometro(pct){
    posicaoTermometro = Math.max(0, Math.min(100, pct));
    marcadorTermometro.style.left = posicaoTermometro + '%';
  }
  atualizarPosicaoTermometro(50);

  marcadorTermometro.addEventListener('pointerdown', function(e){
    arrastandoTermometro = true;
    marcadorTermometro.setPointerCapture(e.pointerId);
  });
  marcadorTermometro.addEventListener('pointermove', function(e){
    if(!arrastandoTermometro) return;
    var retangulo = barraTermometro.getBoundingClientRect();
    var pct = ((e.clientX - retangulo.left) / retangulo.width) * 100;
    atualizarPosicaoTermometro(pct);
  });
  marcadorTermometro.addEventListener('pointerup', function(){ arrastandoTermometro = false; });
  marcadorTermometro.addEventListener('pointercancel', function(){ arrastandoTermometro = false; });

  document.getElementById('botaoConfirmarTermometro').addEventListener('click', function(){
    var zona = posicaoTermometro < 34 ? 'leve' : (posicaoTermometro < 67 ? 'moderado' : 'grave');
    if(zona === 'moderado'){
      retornoTermometro.textContent = 'Isso! Bruno ainda está consciente e suando — é um quadro moderado (exaustão pelo calor), que já pede atenção e cuidados imediatos.';
      retornoTermometro.classList.remove('errado');
      retornoTermometro.classList.add('visivel','certo');
      setTimeout(function(){ mostrarTela('tela-jogo-insolacao-bandeja'); }, 1300);
    } else {
      var mensagem = zona === 'leve'
        ? 'Ainda não — os sintomas de Bruno já passam de um simples desconforto leve. Olhe de novo os sinais.'
        : 'Cuidado — "grave" seria se ele parasse de suar ou perdesse a consciência. Os sinais de Bruno ainda indicam um quadro moderado.';
      registrarErroCaso('insolacao', mensagem);
      retornoTermometro.textContent = mensagem;
      retornoTermometro.classList.remove('certo');
      retornoTermometro.classList.add('visivel','errado');
    }
  });

  function reiniciarTermometro(){
    atualizarPosicaoTermometro(50);
    retornoTermometro.classList.remove('visivel', 'certo', 'errado');
  }

  var jogoBandejaInsolacao = iniciarJogoBandeja({
    prateleiraId: 'prateleiraInsolacao', retornoId: 'retornoInsolacao',
    preenchimentoId: 'preenchimentoInsolacao', rotuloId: 'rotuloInsolacao',
    botaoConfirmarId: 'botaoConcluirInsolacao', totalCorreto: 4, casoId: 'insolacao',
    rotuloCompleto: 'Cuidados aplicados! Bruno está se refrescando.',
    proximaTela: 'tela-final-insolacao'
  });

  document.getElementById('botaoJogarNovamenteInsolacao').addEventListener('click', function(){
    jogoBandejaInsolacao.reiniciar();
    atualizarPosicaoTermometro(50);
    retornoTermometro.classList.remove('visivel');
    mostrarTela('tela-historia-insolacao');
  });

  var listaVideos = [
    { id: '-FDszFvCiWo', titulo: 'Primeiros socorros — vídeo inicial do Sanun', fonte: 'YouTube' },
    { id: '7ug1S1aE_DU', titulo: 'Como fazer RCP em adultos e crianças', fonte: 'Dr. Lucas Silva, emergencista do Hospital Moinhos de Vento' }
  ];
  var videoAtual = 0;
  var videosIndisponiveis = {};
  var tocarAoTrocar = false;
  var jogadorVideo = null;
  var jogadorPronto = false;
  var intervaloVideo = null;
  var apiYoutubeSolicitada = false;
  var temporizadorFalhaVideo = null;
  var velocidadeVideo = 1;
  var videoConcluidoRegistrado = false;
  var botaoPlayVideo = document.getElementById('botaoPlayVideo');
  var barraVideo = document.getElementById('barraVideo');
  var tempoAtualVideo = document.getElementById('tempoAtualVideo');
  var tempoTotalVideo = document.getElementById('tempoTotalVideo');
  var botoesVelocidade = document.querySelectorAll('.video-velocidade-botao');
  var avisoSemVideo = document.getElementById('videoSemArquivo');
  var avisoVideoTexto = document.getElementById('videoSemArquivoTexto');
  var avisoVideoLink = document.getElementById('videoLinkExterno');
  var tituloVideoAtual = document.getElementById('tituloVideoAtual') || document.getElementById('videoTituloAtual');
  var listaVideosEl = document.getElementById('videoLista');
  var avisoVideoRodape = document.getElementById('videoAviso');
  var abertoDeArquivo = (location.protocol === 'file:');

  function formatarTempo(segundos){
    if(isNaN(segundos)) return '0:00';
    var m = Math.floor(segundos / 60);
    var s = Math.floor(segundos % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function mostrarAvisoSemVideo(motivo){
    if(motivo === 'arquivo'){
      avisoVideoTexto.innerHTML = '⚠️ O YouTube só reproduz vídeos incorporados quando a página é aberta por um endereço http(s).<br>Hospede o Sanun (por exemplo, GitHub Pages ou Netlify) ou abra por um servidor local para os vídeos funcionarem aqui dentro.';
    } else if(motivo === 'todos'){
      avisoVideoTexto.innerHTML = '⚠️ Nenhum dos vídeos permite reprodução incorporada neste momento.<br>Verifique sua conexão com a internet ou tente novamente mais tarde.';
    } else {
      avisoVideoTexto.innerHTML = '⚠️ Não foi possível carregar o vídeo aqui.<br>Verifique sua conexão com a internet.';
    }
    avisoVideoLink.href = 'https://www.youtube.com/watch?v=' + listaVideos[videoAtual].id;
    avisoSemVideo.hidden = false;
  }

  function construirListaVideos(){
    if(!listaVideosEl) return;
    listaVideosEl.innerHTML = '';
    listaVideos.forEach(function(v, i){
      var botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'video-item' + (i === videoAtual ? ' ativo' : '') + (videosIndisponiveis[i] ? ' indisponivel' : '');
      var numero = document.createElement('span');
      numero.className = 'video-item-numero';
      numero.textContent = i + 1;
      var texto = document.createElement('span');
      texto.appendChild(document.createTextNode(v.titulo));
      var fonte = document.createElement('span');
      fonte.className = 'video-item-fonte';
      fonte.textContent = videosIndisponiveis[i] ? 'Indisponível para reprodução incorporada' : v.fonte;
      texto.appendChild(fonte);
      botao.appendChild(numero);
      botao.appendChild(texto);
      botao.addEventListener('click', function(){
        if(!apiYoutubeSolicitada){ prepararVideo(); }
        selecionarVideo(i, true);
      });
      listaVideosEl.appendChild(botao);
    });
  }

  function proximoVideoDisponivel(deIndice){
    for(var k = 1; k <= listaVideos.length; k++){
      var j = (deIndice + k) % listaVideos.length;
      if(!videosIndisponiveis[j] && j !== deIndice){ return j; }
    }
    return -1;
  }

  function selecionarVideo(indice, tocar){
    videoAtual = indice;
    tocarAoTrocar = !!tocar;
    videoConcluidoRegistrado = false;
    avisoSemVideo.hidden = true;
    barraVideo.value = 0;
    tempoAtualVideo.textContent = '0:00';
    tempoTotalVideo.textContent = '0:00';
    if(tituloVideoAtual){ tituloVideoAtual.textContent = (indice + 1) + ' de ' + listaVideos.length + ' — ' + listaVideos[indice].titulo; }
    construirListaVideos();
    if(jogadorPronto){
      if(tocar){ jogadorVideo.loadVideoById(listaVideos[indice].id); }
      else { jogadorVideo.cueVideoById(listaVideos[indice].id); }
      jogadorVideo.setPlaybackRate(velocidadeVideo);
    }
  }

  function atualizarControlesVideo(){
    if(!jogadorPronto) return;
    var duracao = jogadorVideo.getDuration();
    var atual = jogadorVideo.getCurrentTime();
    tempoAtualVideo.textContent = formatarTempo(atual);
    tempoTotalVideo.textContent = formatarTempo(duracao);
    if(duracao){ barraVideo.value = (atual / duracao) * 100; }
    if(!videoConcluidoRegistrado && duracao && atual >= duracao * 0.95){
      videoConcluidoRegistrado = true;
      registrarConteudo('videoConcluido');
    }
  }

  function aoMudarEstadoVideo(evento){
    if(evento.data === 1){
      botaoPlayVideo.textContent = '⏸';
      botaoPlayVideo.setAttribute('aria-label', 'Pausar');
      registrarConteudo('videoIniciado');
      clearInterval(intervaloVideo);
      intervaloVideo = setInterval(atualizarControlesVideo, 500);
    } else {
      botaoPlayVideo.textContent = '▶';
      botaoPlayVideo.setAttribute('aria-label', 'Reproduzir');
      clearInterval(intervaloVideo);
      if(evento.data === 0 && !videoConcluidoRegistrado){
        videoConcluidoRegistrado = true;
        registrarConteudo('videoConcluido');
      }
      atualizarControlesVideo();
    }
  }

  /* Códigos de erro do YouTube: 2 e 5 (problema no vídeo/player), 100 (removido ou privado),
     101 e 150 (o dono não permite incorporar), 153 (configuração do player, comum ao abrir direto do arquivo). */
  function aoErroVideo(evento){
    clearTimeout(temporizadorFalhaVideo);
    var codigo = evento && evento.data;
    if(codigo === 153 && abertoDeArquivo){ mostrarAvisoSemVideo('arquivo'); return; }
    videosIndisponiveis[videoAtual] = true;
    var proximo = proximoVideoDisponivel(videoAtual);
    if(proximo === -1){ construirListaVideos(); mostrarAvisoSemVideo('todos'); return; }
    selecionarVideo(proximo, tocarAoTrocar);
  }

  function criarJogadorVideo(){
    var variaveis = { rel: 0, controls: 1, fs: 1, modestbranding: 1, playsinline: 1, hl: 'pt-BR', cc_lang_pref: 'pt' };
    if(/^https?:$/.test(location.protocol)){ variaveis.origin = location.origin; }
    jogadorVideo = new YT.Player('playerYoutube', {
      width: '100%', height: '100%',
      videoId: listaVideos[videoAtual].id,
      playerVars: variaveis,
      events: {
        onReady: function(){
          jogadorPronto = true;
          clearTimeout(temporizadorFalhaVideo);
          try{
            var quadro = jogadorVideo.getIframe();
            quadro.setAttribute('allowfullscreen', '');
            quadro.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen');
            quadro.setAttribute('title', 'Vídeo de primeiros socorros');
          } catch(erro){}
          avisoSemVideo.hidden = true;
          jogadorVideo.setPlaybackRate(velocidadeVideo);
          atualizarControlesVideo();
        },
        onStateChange: aoMudarEstadoVideo,
        onError: aoErroVideo
      }
    });
  }

  function prepararVideo(){
    if(apiYoutubeSolicitada) return;
    apiYoutubeSolicitada = true;
    temporizadorFalhaVideo = setTimeout(function(){ if(!jogadorPronto){ mostrarAvisoSemVideo(abertoDeArquivo ? 'arquivo' : ''); } }, 10000);
    if(window.YT && window.YT.Player){ criarJogadorVideo(); return; }
    window.onYouTubeIframeAPIReady = criarJogadorVideo;
    var roteiro = document.createElement('script');
    roteiro.src = 'https://www.youtube.com/iframe_api';
    roteiro.onerror = function(){ mostrarAvisoSemVideo(); apiYoutubeSolicitada = false; };
    document.head.appendChild(roteiro);
  }

  function pausarVideo(){
    if(jogadorPronto && jogadorVideo.pauseVideo){ jogadorVideo.pauseVideo(); }
  }

  botaoPlayVideo.addEventListener('click', function(){
    if(!jogadorPronto) return;
    if(jogadorVideo.getPlayerState() === 1){ jogadorVideo.pauseVideo(); } else { jogadorVideo.playVideo(); }
  });
  barraVideo.addEventListener('input', function(){
    if(!jogadorPronto) return;
    var duracao = jogadorVideo.getDuration();
    if(duracao){
      jogadorVideo.seekTo((barraVideo.value / 100) * duracao, true);
      atualizarControlesVideo();
    }
  });
  botoesVelocidade.forEach(function(botao){
    botao.addEventListener('click', function(){
      velocidadeVideo = parseFloat(botao.getAttribute('data-velocidade'));
      if(jogadorPronto){ jogadorVideo.setPlaybackRate(velocidadeVideo); }
      botoesVelocidade.forEach(function(b){ b.classList.remove('ativa'); });
      botao.classList.add('ativa');
    });
  });
  selecionarVideo(0, false);

  var partesCorpo = {
    cerebro: {
      nome: 'Cérebro',
      funcao: 'O cérebro controla todo o corpo: pensamentos, movimentos, emoções e os sentidos. Ele comanda o funcionamento dos outros órgãos através do sistema nervoso, enviando e recebendo sinais pela medula espinhal e pelos nervos espalhados pelo corpo todo.',
      cuidados: ['Durma bem todas as noites', 'Use capacete em atividades de risco, como andar de bicicleta ou moto', 'Mantenha a mente ativa com leitura e novos aprendizados', 'Evite bebidas alcoólicas em excesso', 'Controle o estresse e cuide da saúde mental'],
      doencas: ['Enxaqueca', 'AVC (Acidente Vascular Cerebral)', 'Traumatismo craniano', 'Epilepsia'],
      curiosidade: 'O cérebro adulto tem cerca de 86 bilhões de neurônios e consome por volta de 20% de toda a energia que o corpo usa, mesmo representando só 2% do peso corporal.'
    },
    coracao: {
      nome: 'Coração',
      funcao: 'O coração bombeia sangue para todo o corpo, levando oxigênio e nutrientes até cada célula e retirando substâncias que o corpo não precisa mais, como o gás carbônico.',
      cuidados: ['Pratique atividade física regularmente', 'Mantenha uma alimentação equilibrada, com pouco sal e gordura', 'Evite fumar', 'Controle o estresse', 'Faça check-ups e meça a pressão arterial periodicamente'],
      doencas: ['Hipertensão (pressão alta)', 'Arritmia cardíaca', 'Infarto', 'Insuficiência cardíaca'],
      curiosidade: 'O coração bate, em média, cerca de 100 mil vezes por dia, bombeando por volta de 7 mil litros de sangue — sem parar nenhum segundo.'
    },
    pulmoes: {
      nome: 'Pulmões',
      funcao: 'Os pulmões são responsáveis pela respiração: eles levam oxigênio para o sangue e retiram o gás carbônico que o corpo produz, através de milhões de pequenas bolsas chamadas alvéolos.',
      cuidados: ['Não fume e evite ambientes com fumaça', 'Pratique exercícios que ajudem a respiração', 'Fique atento à qualidade do ar', 'Tome as vacinas recomendadas, como a da gripe', 'Mantenha boa postura, que facilita a respiração'],
      doencas: ['Asma', 'Bronquite', 'Pneumonia', 'Enfisema pulmonar'],
      curiosidade: 'Se esticados, os alvéolos dos dois pulmões juntos cobririam uma área parecida com a de uma quadra de tênis.'
    },
    estomago: {
      nome: 'Estômago',
      funcao: 'O estômago recebe os alimentos e começa o processo de digestão, usando ácidos e movimentos para quebrar a comida antes de passá-la para o intestino, onde os nutrientes são absorvidos.',
      cuidados: ['Faça as refeições em horários regulares', 'Mastigue bem os alimentos', 'Evite excesso de frituras e bebida alcoólica', 'Não se deite logo após comer', 'Evite comer rápido demais ou em grande quantidade de uma vez'],
      doencas: ['Gastrite', 'Úlcera', 'Refluxo gastroesofágico', 'Azia frequente'],
      curiosidade: 'O revestimento interno do estômago se renova completamente a cada poucos dias — isso impede que o próprio ácido gástrico, forte o bastante para digerir metal, machuque o órgão.'
    },
    figado: {
      nome: 'Fígado',
      funcao: 'O fígado filtra o sangue, elimina substâncias tóxicas do corpo (incluindo álcool e medicamentos) e produz a bile, que ajuda a digerir gorduras. Também armazena energia na forma de glicogênio.',
      cuidados: ['Evite o consumo excessivo de álcool', 'Mantenha as vacinas contra hepatite em dia', 'Tenha uma alimentação equilibrada', 'Evite o uso indevido de medicamentos', 'Mantenha um peso saudável'],
      doencas: ['Hepatite', 'Esteatose hepática (gordura no fígado)', 'Cirrose'],
      curiosidade: 'O fígado é o único órgão interno capaz de se regenerar: mesmo removendo até 70% dele, consegue voltar praticamente ao tamanho original em poucos meses.'
    },
    rins: {
      nome: 'Rins',
      funcao: 'Os rins filtram o sangue, eliminam substâncias que o corpo não precisa através da urina e ajudam a controlar a pressão arterial e o equilíbrio de água e sais do corpo.',
      cuidados: ['Beba bastante água ao longo do dia', 'Reduza o consumo de sal', 'Evite o uso excessivo de anti-inflamatórios', 'Controle a pressão arterial e o diabetes', 'Não segure a vontade de urinar por muito tempo'],
      doencas: ['Pedra nos rins (cálculo renal)', 'Infecção urinária', 'Insuficiência renal'],
      curiosidade: 'Juntos, os rins filtram todo o sangue do corpo cerca de 40 vezes por dia, processando por volta de 180 litros de líquido para produzir apenas 1 a 2 litros de urina.'
    },
    bracos: {
      nome: 'Braços',
      funcao: 'Os braços permitem que a gente pegue, carregue e manipule objetos, além de ajudar no equilíbrio do corpo. São formados por ossos, músculos, tendões e articulações que trabalham juntos no ombro, cotovelo e punho.',
      cuidados: ['Alongue antes de esforços físicos', 'Evite carregar peso excessivo de uma só vez', 'Mantenha uma boa postura ao usar o celular ou computador', 'Fortaleça a musculatura aos poucos', 'Faça pausas em movimentos repetitivos'],
      doencas: ['Fraturas', 'Tendinite', 'Luxação no ombro ou cotovelo', 'Bursite'],
      curiosidade: 'A mão sozinha tem 27 ossos — ou seja, mais de um quarto de todos os ossos do braço e da mão estão só nos dedos e no pulso.'
    },
    pernas: {
      nome: 'Pernas', 
      funcao: 'As pernas sustentam o corpo e permitem a locomoção: andar, correr, saltar e manter o equilíbrio. O fêmur, localizado na coxa, é o maior e mais forte osso do corpo humano.',
      cuidados: ['Alongue regularmente', 'Use calçados adequados para cada atividade', 'Hidrate-se bem, especialmente em dias de exercício', 'Evite ficar muito tempo na mesma posição', 'Fortaleça a musculatura das pernas aos poucos'],
      doencas: ['Varizes', 'Entorse no tornozelo', 'Cãibras', 'Trombose'],
      curiosidade: 'O fêmur é tão resistente que suporta um peso várias vezes maior que o do corpo — mas um golpe no ângulo errado ainda pode fraturá-lo.'
    }
  };

  var conteudoExtraCorpo = {
  "cerebro": {
    "wiki": "pt:Cérebro_humano|en:Human_brain",
    "alt": "Ilustração do cérebro humano",
    "detalhes": [
      "O cérebro é dividido em regiões com tarefas diferentes: o cérebro propriamente dito, com dois hemisférios, cuida do pensamento, da memória, da fala e da interpretação dos sentidos; o cerebelo coordena o equilíbrio e os movimentos; e o tronco encefálico controla funções automáticas, como a respiração e os batimentos do coração. Os dois hemisférios se comunicam o tempo todo.",
      "A comunicação acontece por meio dos neurônios, que trocam sinais elétricos e químicos. O cérebro é protegido pelo crânio, por três camadas de membranas (as meninges) e por um líquido que amortece impactos. Ele precisa de um fluxo constante de sangue: poucos minutos sem oxigênio já causam lesões, e é por isso que o AVC é uma emergência."
    ],
    "alerta": [
      "Dor de cabeça súbita e muito intensa, a \"pior da vida\"",
      "Rosto caído, fraqueza em um lado do corpo ou fala enrolada (sinais de AVC): ligue 192",
      "Pancada na cabeça seguida de vômitos, sonolência excessiva, confusão ou convulsão",
      "Primeira convulsão ou desmaios sem causa clara"
    ]
  },
  "coracao": {
    "wiki": "pt:Coração|en:Heart",
    "alt": "Ilustração do coração humano",
    "detalhes": [
      "O coração é um músculo do tamanho aproximado de um punho fechado, dividido em quatro câmaras: dois átrios, que recebem o sangue, e dois ventrículos, que o bombeiam. O lado direito envia o sangue aos pulmões para receber oxigênio; o lado esquerdo envia o sangue oxigenado ao resto do corpo.",
      "As válvulas funcionam como portas de mão única, impedindo que o sangue volte. O próprio coração precisa de sangue, que chega pelas artérias coronárias: quando uma delas é bloqueada, ocorre o infarto. Em repouso, um adulto costuma ter entre 60 e 100 batimentos por minuto, e o ritmo sobe durante o esforço, as emoções e a febre."
    ],
    "alerta": [
      "Dor, aperto ou peso no peito, que pode irradiar para o braço, a mandíbula ou as costas: ligue 192",
      "Falta de ar súbita ou cansaço desproporcional ao esforço",
      "Desmaio ou palpitações acompanhadas de tontura",
      "Inchaço nas pernas e cansaço que pioram aos poucos"
    ]
  },
  "pulmoes": {
    "wiki": "pt:Pulmão|en:Lung",
    "alt": "Ilustração dos pulmões humanos",
    "detalhes": [
      "O ar entra pelo nariz ou pela boca, desce pela traqueia e se divide em brônquios, que se ramificam em bronquíolos até chegar aos alvéolos. Nos alvéolos, o oxigênio passa para o sangue e o gás carbônico faz o caminho inverso, para ser eliminado na expiração.",
      "O diafragma, músculo logo abaixo dos pulmões, é o principal responsável pela respiração: ao se contrair, ele aumenta o espaço no tórax e puxa o ar para dentro. Um adulto em repouso respira entre 12 e 20 vezes por minuto. O pulmão direito tem três lobos e o esquerdo, dois, para dar espaço ao coração."
    ],
    "alerta": [
      "Falta de ar em repouso ou que piora rapidamente",
      "Lábios ou pontas dos dedos arroxeados",
      "Tosse com sangue ou que dura mais de 3 semanas",
      "Chiado no peito ou dor ao respirar, principalmente com febre"
    ]
  },
  "estomago": {
    "wiki": "pt:Estômago|en:Stomach",
    "alt": "Ilustração do estômago humano",
    "detalhes": [
      "O estômago é uma bolsa muscular que armazena o alimento e o mistura ao suco gástrico, rico em ácido clorídrico e enzimas, formando uma pasta chamada quimo. A digestão no estômago leva de 2 a 4 horas, dependendo do tipo de refeição.",
      "Uma camada de muco protege a parede do estômago do próprio ácido. Quando essa proteção falha, por exemplo, pela bactéria Helicobacter pylori, pelo uso excessivo de anti-inflamatórios, pelo álcool ou pelo estresse, surgem gastrite e úlcera. Depois, o quimo segue para o intestino delgado, onde ocorre a maior parte da absorção dos nutrientes."
    ],
    "alerta": [
      "Vômito com sangue ou fezes escuras como borra de café",
      "Dor abdominal intensa e persistente",
      "Perda de peso sem explicação ou dificuldade para engolir",
      "Vômitos que não param"
    ]
  },
  "figado": {
    "wiki": "pt:Fígado|en:Liver",
    "alt": "Ilustração do fígado humano",
    "detalhes": [
      "O fígado é a maior glândula do corpo e fica no lado direito da parte superior do abdome. Ele recebe o sangue que vem do intestino, filtra o que há de tóxico, transforma nutrientes, armazena vitaminas e glicose e produz proteínas importantes, como as da coagulação do sangue.",
      "A bile, produzida pelo fígado e armazenada na vesícula biliar, ajuda a digerir gorduras. Como o fígado quase não dói, as doenças podem avançar em silêncio: a hepatite, por exemplo, muitas vezes só é descoberta em exames. As hepatites A e B podem ser prevenidas por vacinas."
    ],
    "alerta": [
      "Pele e olhos amarelados (icterícia)",
      "Urina escura e fezes muito claras",
      "Inchaço na barriga e dor no lado direito do abdome",
      "Cansaço extremo, enjoo persistente e coceira pelo corpo todo"
    ]
  },
  "rins": {
    "wiki": "pt:Rim|en:Kidney",
    "alt": "Ilustração dos rins humanos",
    "detalhes": [
      "Cada pessoa costuma ter dois rins, do tamanho de um punho, na região lombar. Cada rim tem cerca de 1 milhão de pequenos filtros, os néfrons, que retiram do sangue resíduos e o excesso de água e sais, formando a urina, que desce até a bexiga pelos ureteres.",
      "Além de filtrar, os rins ajudam a controlar a pressão arterial, produzem um hormônio que estimula a formação de glóbulos vermelhos e ativam a vitamina D, importante para os ossos. Hipertensão e diabetes são as principais causas de doença renal crônica, por isso controlá-las protege os rins."
    ],
    "alerta": [
      "Dor forte nas costas ou na lateral do corpo que desce para a virilha (cólica renal)",
      "Ardência ao urinar com febre e calafrios",
      "Sangue na urina ou urina muito espumosa",
      "Inchaço nos olhos, nos pés e nas pernas"
    ]
  },
  "bracos": {
    "wiki": "pt:Membro_superior|en:Upper_limb",
    "alt": "Ossos e músculos do membro superior",
    "detalhes": [
      "O braço é formado por três ossos principais: o úmero, que vai do ombro ao cotovelo, e o rádio e a ulna, que vão do cotovelo ao punho. O ombro é a articulação mais móvel do corpo e, justamente por isso, a mais sujeita a luxações. O cotovelo funciona como uma dobradiça, e o punho permite movimentos finos.",
      "Músculos como o bíceps, o tríceps e o deltoide trabalham em pares: enquanto um se contrai, o outro relaxa. Os tendões ligam músculos a ossos, e os ligamentos unem os ossos entre si. Movimentos repetitivos, má postura e esforço sem preparo podem inflamar tendões e comprimir nervos, como acontece na síndrome do túnel do carpo."
    ],
    "alerta": [
      "Dor, deformidade ou inchaço após queda ou pancada",
      "Formigamento ou perda de força que não passa",
      "Dor no braço com falta de ar ou suor frio (pode ser infarto): ligue 192",
      "Dedos frios, roxos ou sem sensibilidade"
    ]
  },
  "pernas": {
    "wiki": "pt:Membro_inferior|en:Lower_limb",
    "alt": "Ossos e músculos do membro inferior",
    "detalhes": [
      "Os ossos principais da perna são o fêmur (na coxa), a patela (no joelho), a tíbia e a fíbula (na canela). As pernas sustentam o peso do corpo e absorvem o impacto de cada passo. Os grandes músculos da coxa e da panturrilha também ajudam a empurrar o sangue de volta ao coração, o que se chama \"bomba muscular\".",
      "Por isso, ficar muito tempo parado, sentado ou em pé dificulta o retorno do sangue e pode favorecer inchaço, varizes e, em casos mais graves, trombose. Movimentar-se com frequência, usar calçados confortáveis e fazer exercícios de fortalecimento protege os joelhos, os tornozelos e a circulação."
    ],
    "alerta": [
      "Dor, inchaço, calor e vermelhidão em uma só perna, principalmente após viagem longa ou repouso prolongado",
      "Impossibilidade de apoiar o pé ou deformidade após trauma",
      "Falta de ar súbita junto com dor na perna (pode ser embolia): ligue 192",
      "Ferida que não cicatriza, sobretudo em pessoas com diabetes"
    ]
  }
};

  function abrirParteCorpo(chave){
    var dados = partesCorpo[chave];
    if(!dados) return;
    registrarConteudo('corpo', chave);
    var icone = document.getElementById('parteIcone');
    if(icone){
      icone.textContent = dados.icone || '';
      if(dados.cor){ icone.style.background = dados.cor; }
    }
    document.getElementById('parteNome').textContent = dados.nome;
    document.getElementById('parteFuncao').textContent = dados.funcao;
    document.getElementById('parteCuriosidade').textContent = dados.curiosidade;
    var extraCorpo = conteudoExtraCorpo[chave] || {};
    criarParagrafos(document.getElementById('parteDetalhes'), extraCorpo.detalhes);
    preencherLista(document.getElementById('parteAlerta'), extraCorpo.alerta);
    definirFigura(document.getElementById('parteFigura'), extraCorpo.wiki, extraCorpo.alt);
    var listaCuidados = document.getElementById('parteCuidados');
    listaCuidados.innerHTML = '';
    dados.cuidados.forEach(function(c){
      var li = document.createElement('li');
      li.textContent = c;
      listaCuidados.appendChild(li);
    });
    var listaDoencas = document.getElementById('parteDoencas');
    listaDoencas.innerHTML = '';
    dados.doencas.forEach(function(d){
      var li = document.createElement('li');
      li.textContent = d;
      listaDoencas.appendChild(li);
    });
    mostrarTela('tela-parte-corpo');
  }

  document.querySelectorAll('.parte-corpo, .chip-parte').forEach(function(parte){
    parte.addEventListener('click', function(){ abrirParteCorpo(parte.getAttribute('data-parte')); });
    parte.addEventListener('keydown', function(e){
      if(e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        abrirParteCorpo(parte.getAttribute('data-parte'));
      }
    });
  });

  var gruposAlimentares = {
    cereais: {
      nome: 'Cereais, pães e tubérculos',
      porcoes: '5 a 6 porções por dia — é a base da alimentação, deve ser o grupo mais presente no dia a dia.',
      representantes: ['Arroz', 'Trigo (pão, macarrão)', 'Milho', 'Batata', 'Mandioca', 'Aveia'],
      beneficios: ['Principal fonte de energia (carboidratos)', 'Prefira versões integrais, ricas em fibras', 'Ajudam a manter a saciedade', 'Fornecem vitaminas do complexo B'],
      receitas: ['Arroz integral com legumes refogados', 'Pão integral com abacate amassado'],
      curiosidade: 'O trigo integral mantém o farelo e o gérmen do grão, por isso tem bem mais fibra e nutrientes do que a farinha branca refinada.'
    },
    verduras: {
      nome: 'Verduras e legumes',
      porcoes: '3 porções por dia, de preferência variando as cores no prato.',
      representantes: ['Alface', 'Brócolis', 'Cenoura', 'Abobrinha', 'Tomate', 'Couve'],
      beneficios: ['Ricos em vitaminas, minerais e fibras', 'Ajudam a digestão', 'Baixa caloria e alta nutrição'],
      receitas: ['Salada colorida com folhas variadas', 'Legumes assados com ervas'],
      curiosidade: 'Quanto mais cores diferentes no prato, maior a variedade de vitaminas e antioxidantes — cada cor costuma indicar um nutriente diferente.'
    },
    frutas: {
      nome: 'Frutas',
      porcoes: '3 a 5 porções por dia, uma ótima opção de lanche entre as refeições.',
      representantes: ['Banana', 'Maçã', 'Laranja', 'Mamão', 'Manga', 'Melancia'],
      beneficios: ['Fonte de vitaminas, como a vitamina C', 'Ricas em fibras e antioxidantes', 'Boa opção de lanche saudável'],
      receitas: ['Salada de frutas com aveia', 'Vitamina de banana com leite'],
      curiosidade: 'Comer a fruta inteira, em vez de só o suco coado, preserva as fibras — elas ajudam a digestão e dão mais saciedade.'
    },
    proteinas: {
      nome: 'Leites, carnes, ovos e leguminosas',
      porcoes: '2 a 3 porções por dia, alternando entre as diferentes fontes.',
      representantes: ['Feijão', 'Lentilha', 'Ovos', 'Frango', 'Peixe', 'Leite e queijo'],
      beneficios: ['Fonte de proteínas para os músculos', 'Fornecem ferro e cálcio', 'Ajudam na formação e reparo dos tecidos'],
      receitas: ['Feijão com arroz e salada', 'Omelete de legumes'],
      curiosidade: 'A combinação de arroz com feijão forma uma proteína completa, tão boa quanto a da carne, com todos os aminoácidos essenciais.'
    },
    acucares: {
      nome: 'Açúcares e gorduras', 
      porcoes: 'Consumo moderado — é o grupo do topo da pirâmide, o que deve aparecer menos no dia a dia.',
      representantes: ['Doces', 'Refrigerantes', 'Frituras', 'Manteiga', 'Óleo'],
      beneficios: ['Fornecem energia rápida, mas devem ser consumidos com moderação', 'O excesso está ligado à obesidade e outras doenças'],
      receitas: ['Prefira frutas no lugar de doces industrializados', 'Use azeite com moderação no preparo dos alimentos'],
      curiosidade: 'A Organização Mundial da Saúde recomenda que açúcares adicionados fiquem abaixo de 10% das calorias totais do dia — e, idealmente, abaixo de 5%.'
    }
  };

  var conteudoExtraAlimentos = {
  "cereais": {
    "wiki": "pt:Cereal|en:Cereal",
    "alt": "Grãos de cereais",
    "detalhes": [
      "Os cereais (arroz, trigo, milho, aveia) e os tubérculos (batata, mandioca, inhame) são ricos em carboidratos complexos, que o corpo transforma em glicose, o principal combustível do cérebro e dos músculos. Nas versões integrais, o grão mantém a casca, que traz fibras, vitaminas do complexo B, ferro e magnésio.",
      "As fibras retardam a absorção do açúcar, aumentam a saciedade e ajudam o funcionamento do intestino. Os cereais refinados, como a farinha branca, perdem parte desses nutrientes. Eles não são proibidos, mas funcionam melhor combinados com feijão, legumes e verduras."
    ],
    "dicas": [
      "Prefira arroz integral, aveia e pães com grãos inteiros, e confira se \"integral\" é o primeiro ingrediente do rótulo",
      "Varie: mandioca, batata-doce, inhame, milho e cará também fazem parte do grupo",
      "Cozinhe batata e mandioca em água ou assadas, em vez de fritas",
      "Combine com feijão e vegetais para montar refeições completas"
    ],
    "atencao": [
      "Pães, bolos e biscoitos industrializados costumam ter muito açúcar, sal e gordura",
      "Pessoas com doença celíaca ou sensibilidade ao glúten devem evitar trigo, centeio e cevada, com orientação médica",
      "Quem tem diabetes precisa de acompanhamento para ajustar as porções de carboidratos"
    ]
  },
  "verduras": {
    "wiki": "pt:Hortaliça|en:Vegetable",
    "alt": "Verduras e legumes variados",
    "detalhes": [
      "As verduras (folhas como alface, couve e rúcula) e os legumes (cenoura, abobrinha, tomate, chuchu) fornecem vitaminas A, C e do complexo B, minerais como potássio e magnésio, fibras e substâncias antioxidantes. Têm poucas calorias e bastante volume, o que ajuda na saciedade.",
      "A cor costuma indicar nutrientes diferentes: o verde-escuro traz ferro e folato, o laranja traz betacaroteno (que vira vitamina A), o vermelho traz licopeno e o roxo traz antocianinas. Por isso, quanto mais colorido o prato, mais variada é a nutrição."
    ],
    "dicas": [
      "Metade do prato do almoço e do jantar pode ser de verduras e legumes",
      "Lave em água corrente e higienize conforme a orientação da vigilância sanitária, respeitando a diluição indicada no rótulo do produto",
      "Prefira os alimentos da estação, que são mais frescos e baratos",
      "Cozinhe no vapor ou refogue pouco, para preservar os nutrientes",
      "Aproveite talos e folhas (bem lavados) em refogados e bolinhos"
    ],
    "atencao": [
      "Vegetais crus mal lavados podem estar contaminados",
      "Quem usa anticoagulante deve conversar com o médico sobre o consumo de folhas muito ricas em vitamina K, como a couve",
      "Saladas prontas e molhos industrializados podem ter muito sal e gordura"
    ]
  },
  "frutas": {
    "wiki": "pt:Fruta|en:Fruit",
    "alt": "Frutas variadas",
    "detalhes": [
      "As frutas fornecem vitaminas (principalmente a C), potássio, fibras e antioxidantes, e adoçam a alimentação de forma natural. A vitamina C, por exemplo, ajuda na cicatrização e na absorção do ferro de origem vegetal.",
      "O açúcar natural das frutas vem acompanhado de fibras, água e outros nutrientes, o que torna a absorção mais lenta que a do açúcar adicionado a bolos e refrigerantes. Por isso, a fruta inteira é uma ótima sobremesa e um bom lanche."
    ],
    "dicas": [
      "Prefira a fruta inteira ao suco: o suco perde fibras e facilita o consumo exagerado de açúcar",
      "Coma frutas da estação e varie as cores ao longo da semana",
      "Deixe frutas lavadas à vista, na fruteira ou na geladeira",
      "Use frutas bem maduras em vitaminas, bolos e compotas, sem açúcar adicionado"
    ],
    "atencao": [
      "Sucos de caixinha e néctares costumam ter açúcar adicionado",
      "Frutas secas concentram açúcar, então as porções devem ser pequenas",
      "Quem tem diabetes ou doença renal deve conversar com o profissional de saúde sobre quais frutas e quantidades escolher"
    ]
  },
  "proteinas": {
    "wiki": "pt:Leguminosa|en:Legume",
    "alt": "Leguminosas como feijão e lentilha",
    "detalhes": [
      "Este grupo reúne alimentos ricos em proteínas, que formam e reparam músculos, pele, cabelos e enzimas: leite e derivados, carnes, aves, peixes, ovos e leguminosas (feijão, lentilha, grão-de-bico, ervilha e soja). Eles também fornecem ferro, zinco, vitamina B12 e cálcio.",
      "Os peixes, principalmente os de águas frias, fornecem ômega-3, que protege o coração. O feijão traz proteína, fibras e ferro. O cálcio do leite, do iogurte e dos queijos é fundamental para ossos e dentes, principalmente na infância, na adolescência e na velhice."
    ],
    "dicas": [
      "Alterne as fontes ao longo da semana: feijão, ovos, peixe, frango, carne e leite",
      "Prefira cortes magros e retire a pele das aves e a gordura visível das carnes",
      "Cozinhe, asse ou grelhe mais do que frite",
      "Para absorver melhor o ferro do feijão, combine-o com alimentos ricos em vitamina C, como laranja ou limão"
    ],
    "atencao": [
      "Evite o excesso de embutidos (salsicha, presunto, linguiça, mortadela), ricos em sal e conservantes",
      "Carnes e ovos devem ser bem cozidos para evitar contaminações",
      "Alergia ao leite e ao ovo é comum na infância e exige acompanhamento profissional"
    ]
  },
  "acucares": {
    "wiki": "pt:Açúcar|en:Sugar",
    "alt": "Açúcar refinado",
    "detalhes": [
      "Este grupo reúne alimentos que dão muita energia, mas poucos nutrientes: açúcares (açúcar de mesa, doces, refrigerantes) e gorduras (óleos, manteiga, frituras). O corpo precisa de gorduras, que ajudam a absorver as vitaminas A, D, E e K, mas em quantidade pequena e de boa qualidade, como azeite, castanhas e abacate.",
      "O excesso de açúcar e de gorduras saturadas e trans está ligado à obesidade, ao diabetes tipo 2, à hipertensão e às doenças do coração. O açúcar também se esconde em molhos, iogurtes saborizados, achocolatados e sucos industrializados, e por isso ler o rótulo faz diferença."
    ],
    "dicas": [
      "Troque refrigerante e suco de caixinha por água, água com limão ou frutas",
      "Reduza o açúcar do café e dos sucos aos poucos, até o paladar se acostumar",
      "Prefira assar, grelhar e cozinhar a fritar",
      "Doces e guloseimas podem existir, mas como exceção e em pequenas porções"
    ],
    "atencao": [
      "Evite a gordura trans, presente em alguns biscoitos recheados, margarinas e frituras industrializadas",
      "O sal também deve ser moderado: o limite geral recomendado é de menos de 5 g por dia (cerca de uma colher de chá)",
      "Crianças pequenas não precisam de açúcar adicionado nos primeiros anos de vida"
    ]
  }
};

  function abrirGrupoAlimentar(chave){
    var dados = gruposAlimentares[chave];
    if(!dados) return;
    registrarConteudo('alimentacao', chave);
    var alimentoIcone = document.getElementById('alimentoIcone');
    alimentoIcone.textContent = dados.icone;
    alimentoIcone.style.background = dados.cor;
    document.getElementById('alimentoNome').textContent = dados.nome;
    document.getElementById('alimentoPorcoes').textContent = dados.porcoes;
    document.getElementById('alimentoCuriosidade').textContent = dados.curiosidade;
    var extraAlim = conteudoExtraAlimentos[chave] || {};
    criarParagrafos(document.getElementById('alimentoDetalhes'), extraAlim.detalhes);
    preencherLista(document.getElementById('alimentoDicas'), extraAlim.dicas);
    preencherLista(document.getElementById('alimentoAtencao'), extraAlim.atencao);
    definirFigura(document.getElementById('alimentoFigura'), extraAlim.wiki, extraAlim.alt);
    var listaRepresentantes = document.getElementById('alimentoRepresentantes');
    listaRepresentantes.innerHTML = '';
    dados.representantes.forEach(function(r){
      var li = document.createElement('li');
      li.textContent = r;
      listaRepresentantes.appendChild(li);
    });
    var listaBeneficios = document.getElementById('alimentoBeneficios');
    listaBeneficios.innerHTML = '';
    dados.beneficios.forEach(function(b){
      var li = document.createElement('li');
      li.textContent = b;
      listaBeneficios.appendChild(li);
    });
    var listaReceitas = document.getElementById('alimentoReceitas');
    listaReceitas.innerHTML = '';
    dados.receitas.forEach(function(r){
      var li = document.createElement('li');
      li.textContent = r;
      listaReceitas.appendChild(li);
    });
    mostrarTela('tela-detalhe-alimento');
  }

  document.querySelectorAll('.grupo-alimentar, .cartao-alimento').forEach(function(el){
    el.addEventListener('click', function(){ abrirGrupoAlimentar(el.getAttribute('data-grupo')); });
    el.addEventListener('keydown', function(e){
      if(e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        abrirGrupoAlimentar(el.getAttribute('data-grupo'));
      }
    });
  });

  var circuloRespiracao = document.getElementById('circuloRespiracao');
  var faseRespiracao = document.getElementById('faseRespiracao');
  var botaoRespiracao = document.getElementById('botaoRespiracao');
  var respirando = false;
  var tempoRespiracao = null;

  function cicloRespiracao(fase){
    if(!respirando) return;
    if(fase === 'inspire'){
      faseRespiracao.textContent = 'Inspire...';
      circuloRespiracao.classList.add('respiracao-expandido');
      tempoRespiracao = setTimeout(function(){ cicloRespiracao('segure1'); }, 4000);
    } else if(fase === 'segure1'){
      faseRespiracao.textContent = 'Segure...';
      tempoRespiracao = setTimeout(function(){ cicloRespiracao('expire'); }, 4000);
    } else if(fase === 'expire'){
      faseRespiracao.textContent = 'Solte o ar...';
      circuloRespiracao.classList.remove('respiracao-expandido');
      tempoRespiracao = setTimeout(function(){ cicloRespiracao('segure2'); }, 4000);
    } else if(fase === 'segure2'){
      faseRespiracao.textContent = 'Segure...';
      tempoRespiracao = setTimeout(function(){ cicloRespiracao('inspire'); }, 4000);
    }
  }

  botaoRespiracao.addEventListener('click', function(){
    if(!respirando){
      respirando = true;
      botaoRespiracao.textContent = 'Parar';
      registrarConteudo('respiracao');
      cicloRespiracao('inspire');
    } else {
      respirando = false;
      clearTimeout(tempoRespiracao);
      botaoRespiracao.textContent = 'Começar';
      faseRespiracao.textContent = 'Toque em começar para iniciar';
      circuloRespiracao.classList.remove('respiracao-expandido');
    }
  });

  function criarTemporizador(cfg){
    var numero = document.getElementById(cfg.numeroId);
    var anel = document.getElementById(cfg.anelId);
    var botaoIniciar = document.getElementById(cfg.botaoIniciarId);
    var botaoReiniciar = document.getElementById(cfg.botaoReiniciarId);
    var raio = 86;
    var circunferenciaAnel = 2 * Math.PI * raio;
    anel.style.strokeDasharray = circunferenciaAnel;
    var duracaoAtual = cfg.duracaoPadrao;
    var restante = duracaoAtual;
    var rodando = false;
    var intervalo = null;

    function atualizarVisual(){
      numero.textContent = restante;
      var pct = restante / duracaoAtual;
      anel.style.strokeDashoffset = circunferenciaAnel * (1 - pct);
    }

    function pararIntervalo(){
      rodando = false;
      clearInterval(intervalo);
      botaoIniciar.textContent = 'Iniciar';
    }

    function definirDuracao(segundos){
      pararIntervalo();
      duracaoAtual = segundos;
      restante = segundos;
      atualizarVisual();
    }

    function alternar(){
      if(rodando){
        pararIntervalo();
        botaoIniciar.textContent = 'Continuar';
        return;
      }
      rodando = true;
      botaoIniciar.textContent = 'Pausar';
      intervalo = setInterval(function(){
        restante--;
        atualizarVisual();
        if(restante <= 0){
          pararIntervalo();
          if(cfg.aoCompletar){ cfg.aoCompletar(); }
        }
      }, 1000);
    }

    botaoIniciar.addEventListener('click', alternar);
    botaoReiniciar.addEventListener('click', function(){ definirDuracao(duracaoAtual); });
    definirDuracao(cfg.duracaoPadrao);

    return { definirDuracao: definirDuracao };
  }

  var alongamentos = [
    { nome: 'Alongamento de pescoço', duracao: 20, icone: '🧘', texto: 'Incline a cabeça suavemente para o lado, sentindo o alongamento na lateral do pescoço. Troque de lado na metade do tempo.' },
    { nome: 'Alongamento de ombros', duracao: 20, icone: '🤸', texto: 'Leve um braço estendido à frente do corpo e puxe-o suavemente com o outro braço, sentindo o alongamento no ombro.' },
    { nome: 'Alongamento de tronco', duracao: 20, icone: '🙆', texto: 'Em pé, incline o tronco lateralmente com um braço para cima, sentindo o alongamento na lateral do corpo.' },
    { nome: 'Alongamento de panturrilha', duracao: 20, icone: '🦵', texto: 'Apoie as mãos numa parede, uma perna à frente e outra atrás esticada, pressionando o calcanhar de trás no chão.' },
    { nome: 'Alongamento de quadríceps', duracao: 20, icone: '🧍', texto: 'Em pé, segure o tornozelo atrás do corpo, puxando o pé em direção ao glúteo, mantendo os joelhos próximos.' }
  ];
  var extrasAlongamento = [
  {
    "wiki": "https://th.bing.com/th/id/OIP.G3v3op8hyeGSnSrDNnS5LQHaGS?w=209&h=180&c=7&r=0&o=7&pid=1.7&rm=3",
    "alt": "Músculos do pescoço",
    "musculos": "Trapézio superior, esternocleidomastóideo e escalenos, os músculos que ficam tensos com a má postura e o uso prolongado do celular e do computador.",
    "dica": "Mantenha os ombros relaxados e o olhar à frente. Incline a cabeça devagar, respire fundo e solte o ar ao longo do alongamento.",
    "erros": [
      "Puxar a cabeça com força com a mão",
      "Girar o pescoço bruscamente em círculos",
      "Levantar o ombro do lado que está sendo alongado"
    ]
  },
  {
    "wiki": "https://th.bing.com/th/id/OIP.joy47gFIpF_dS2PO6nN8DQHaHa?w=206&h=205&c=7&r=0&o=7&pid=1.7&rm=3",
    "alt": "Músculo deltoide do ombro",
    "musculos": "Deltoide (parte de trás), músculos que sustentam a escápula e a musculatura do manguito rotador.",
    "dica": "Mantenha o braço na altura do peito, com o cotovelo esticado, e puxe suavemente com a outra mão, sem girar o tronco.",
    "erros": [
      "Puxar o braço até sentir dor aguda",
      "Encolher os ombros em direção às orelhas",
      "Prender a respiração"
    ]
  },
  {
    "wiki": "https://turinha-static.pkds.it/blog/production/2020/03/22203337/7.jpg",
    "alt": "Coluna vertebral humana",
    "musculos": "Músculos oblíquos do abdome, quadrado lombar e grande dorsal, que ajudam a flexibilidade lateral do tronco.",
    "dica": "Mantenha os pés firmes na largura dos ombros, estenda-se para cima antes de inclinar e incline para o lado, sem girar o corpo.",
    "erros": [
      "Inclinar para a frente ou para trás em vez de para o lado",
      "Dobrar os joelhos ou levantar um pé do chão",
      "Forçar além do ponto de leve desconforto"
    ]
  },
  {
    "wiki": "https://th.bing.com/th/id/OIP.bWT2rYMfde4szyj55AUEuQAAAA?w=223&h=180&c=7&r=0&o=7&pid=1.7&rm=3",
    "alt": "Músculo gastrocnêmio da panturrilha",
    "musculos": "Gastrocnêmio (o \"gêmeos\") e sóleo, os músculos da panturrilha, importantes para andar, correr e saltar.",
    "dica": "Mantenha o calcanhar de trás totalmente apoiado no chão, com o pé voltado para a frente e a perna de trás esticada.",
    "erros": [
      "Levantar o calcanhar do chão",
      "Fazer movimentos de \"balanço\" (ricochete)",
      "Virar o pé para o lado"
    ]
  },
  {
    "wiki": "https://saocamilo-sp.br/wp-content/uploads/2020/04/noticia-content-a22-5.jpg",
    "alt": "Músculo quadríceps da coxa",
    "musculos": "Quadríceps femoral, o grande músculo da frente da coxa, responsável por esticar o joelho.",
    "dica": "Apoie uma mão na parede para manter o equilíbrio, mantenha os joelhos próximos e o quadril alinhado, com o abdome levemente contraído.",
    "erros": [
      "Arquear demais a lombar",
      "Abrir o joelho que está sendo alongado para longe do outro",
      "Puxar o pé com força até doer o joelho"
    ]
  }
];
  var extrasCalistenia = [
  {
    "wiki": "https://blogeducacaofisica.com.br/wp-content/uploads/2022/05/polichinelo.jpeg",
    "alt": "Exercício de polichinelo",
    "musculos": "Exercício de corpo inteiro: pernas, glúteos, ombros e coração. É um bom exercício aeróbico para aquecer.",
    "dica": "Aterrisse de forma suave, com os joelhos levemente flexionados, e mantenha o ritmo constante.",
    "erros": [
      "Aterrissar com as pernas totalmente esticadas ou sobre os calcanhares",
      "Prender a respiração",
      "Fazer o movimento muito rápido e perder o controle"
    ],
    "alternativa": "Se tiver dor nas articulações, faça o passo lateral: afaste uma perna de cada vez, sem pular, e levante os braços."
  },
  {
    "wiki": "https://th.bing.com/th/id/OIP.QYeEWKmYMaN2t3VL0CYqyQHaFC?w=191&h=180&c=7&r=0&o=7&pid=1.7&rm=3",
    "alt": "Exercício de agachamento",
    "musculos": "Quadríceps, glúteos, músculos posteriores da coxa e abdome, que estabilizam o tronco.",
    "dica": "Aponte os joelhos na mesma direção dos pés, mantenha os calcanhares no chão, o peito aberto e o olhar à frente.",
    "erros": [
      "Deixar os joelhos caírem para dentro",
      "Tirar os calcanhares do chão",
      "Curvar a coluna ao descer"
    ],
    "alternativa": "Agache até onde conseguir manter a postura, ou use uma cadeira atrás de você como referência para sentar e levantar."
  },
  {
    "wiki": "https://th.bing.com/th/id/OIP.tO54gBo7kf_mO0AiQ62r8QHaHa?w=174&h=180&c=7&r=0&o=7&pid=1.7&rm=3",
    "alt": "Exercício de flexão de braço",
    "musculos": "Peitoral, tríceps, ombros (deltoide) e abdome.",
    "dica": "Mantenha o corpo alinhado, da cabeça aos calcanhares, e desça controlando o movimento, com os cotovelos a cerca de 45° do tronco.",
    "erros": [
      "Deixar o quadril cair ou subir demais",
      "Abrir demais os cotovelos",
      "Não descer o suficiente, fazendo meio movimento"
    ],
    "alternativa": "Apoie os joelhos no chão ou faça a flexão com as mãos na parede ou em uma bancada firme, e aumente a dificuldade aos poucos."
  },
  {
    "wiki": "https://th.bing.com/th/id/OIP.QLrXu5CzO-8aqLFIBfaorgHaE8?w=232&h=180&c=7&r=0&o=7&pid=1.7&rm=3",
    "alt": "Exercício de prancha",
    "musculos": "Abdome (principalmente o transverso e o reto abdominal), ombros, glúteos e lombar, formando o chamado \"core\".",
    "dica": "Alinhe o corpo, contraia o abdome e os glúteos e continue respirando normalmente. Mantenha o olhar para o chão.",
    "erros": [
      "Quadril muito alto ou muito baixo",
      "Prender a respiração",
      "Deixar o pescoço cair ou esticar demais"
    ],
    "alternativa": "Apoie os joelhos no chão ou faça intervalos menores, de 10 a 15 segundos, e aumente aos poucos."
  },
  {
    "wiki": "https://tse1.mm.bing.net/th/id/OIP.TzncN2-FxKAp8bphgf8aygHaE8?r=0&pid=ImgDet&w=191&h=127&c=7&o=7&rm=3",
    "alt": "Exercício de afundo (passada)",
    "musculos": "Quadríceps, glúteos e músculos posteriores da coxa, além de trabalhar o equilíbrio.",
    "dica": "Dê um passo amplo o suficiente para o joelho da frente ficar sobre o tornozelo, e mantenha o tronco ereto e o abdome firme.",
    "erros": [
      "Passo curto demais, que sobrecarrega o joelho",
      "Deixar o joelho da frente cair para dentro",
      "Inclinar o tronco para a frente"
    ],
    "alternativa": "Segure-se em uma parede ou cadeira para se equilibrar, ou diminua a profundidade da descida."
  }
];

  function montarExtraExercicio(recipiente, extra){
    recipiente.innerHTML = '';
    if(!extra) return;
    function bloco(titulo, conteudo, classe){
      if(!conteudo || (conteudo.length === 0)) return;
      var div = document.createElement('div');
      div.className = 'bloco-info' + (classe ? ' ' + classe : '');
      var h3 = document.createElement('h3');
      h3.textContent = titulo;
      div.appendChild(h3);
      if(Array.isArray(conteudo)){
        var ul = document.createElement('ul');
        preencherLista(ul, conteudo);
        div.appendChild(ul);
      } else {
        var p = document.createElement('p');
        p.className = 'historia-texto';
        p.style.margin = '0';
        p.textContent = conteudo;
        div.appendChild(p);
      }
      recipiente.appendChild(div);
    }
    bloco('💪 Músculos trabalhados', extra.musculos);
    bloco('✅ Dica de execução', extra.dica, 'cuidados');
    bloco('⚠️ Erros comuns', extra.erros, 'sintomas');
    bloco('🌱 Versão mais leve', extra.alternativa);
  }

  var alongamentoIndice = 0;

  var temporizadorAlongamento = criarTemporizador({
    numeroId: 'alongamentoTempo', anelId: 'alongamentoAnelPreenchimento',
    botaoIniciarId: 'alongamentoBotaoIniciar', botaoReiniciarId: 'alongamentoBotaoReiniciar',
    duracaoPadrao: alongamentos[0].duracao,
    aoCompletar: function(){ registrarConteudo('alongamento'); }
  });

  function mostrarAlongamento(indice){
    alongamentoIndice = indice;
    var item = alongamentos[indice];
    document.getElementById('alongamentoIcone').textContent = item.icone;
    document.getElementById('alongamentoNome').textContent = item.nome;
    document.getElementById('alongamentoTexto').textContent = item.texto;
    document.getElementById('alongamentoContador').textContent = (indice + 1) + ' de ' + alongamentos.length;
    var extraAl = extrasAlongamento[indice] || {};
    definirFigura(document.getElementById('alongamentoFigura'), extraAl.wiki, extraAl.alt);
    montarExtraExercicio(document.getElementById('alongamentoExtra'), extraAl);
    temporizadorAlongamento.definirDuracao(item.duracao);
  }

  document.getElementById('alongamentoAnterior').addEventListener('click', function(){
    mostrarAlongamento((alongamentoIndice - 1 + alongamentos.length) % alongamentos.length);
  });
  document.getElementById('alongamentoProximo').addEventListener('click', function(){
    mostrarAlongamento((alongamentoIndice + 1) % alongamentos.length);
  });
  mostrarAlongamento(0);

  var listaCalistenia = [
    { nome: 'Polichinelos', tipo: 'tempo', duracao: 30, series: '3 séries', descanso: 30, icone: '🤾', texto: 'Pule abrindo pernas e braços ao mesmo tempo, retornando à posição inicial. Mantenha o ritmo constante.' },
    { nome: 'Agachamento', tipo: 'repeticoes', repeticoes: '12 repetições', series: '3 séries', descanso: 30, icone: '🏋️', texto: 'Pés na largura dos ombros, desça como se fosse sentar numa cadeira, mantendo a coluna reta, e suba controladamente.' },
    { nome: 'Flexão de braço', tipo: 'repeticoes', repeticoes: '8 repetições', series: '3 séries', descanso: 45, icone: '💪', texto: 'Apoie mãos e pés no chão, corpo alinhado, flexione os cotovelos até quase tocar o chão e empurre de volta.' },
    { nome: 'Prancha', tipo: 'tempo', duracao: 30, series: '3 séries', descanso: 30, icone: '🧘‍♂️', texto: 'Apoie antebraços e pontas dos pés no chão, mantendo o corpo reto como uma tábua, sem deixar o quadril cair.' },
    { nome: 'Afundo (passada)', tipo: 'repeticoes', repeticoes: '10 de cada lado', series: '3 séries', descanso: 30, icone: '🚶', texto: 'Dê um passo à frente e desça o joelho de trás em direção ao chão, mantendo o tronco ereto, depois volte e troque de perna.' }
  ];
  var calisteniaIndice = 0;

  var temporizadorCalistenia = criarTemporizador({
    numeroId: 'calisteniaTempo', anelId: 'calisteniaAnelPreenchimento',
    botaoIniciarId: 'calisteniaBotaoIniciar', botaoReiniciarId: 'calisteniaBotaoReiniciar',
    duracaoPadrao: listaCalistenia[0].duracao,
    aoCompletar: function(){ registrarConteudo('calistenia'); }
  });

  function mostrarCalistenia(indice){
    calisteniaIndice = indice;
    var item = listaCalistenia[indice];
    document.getElementById('calisteniaIcone').textContent = item.icone;
    document.getElementById('calisteniaNome').textContent = item.nome;
    document.getElementById('calisteniaTexto').textContent = item.texto;
    document.getElementById('calisteniaContador').textContent = (indice + 1) + ' de ' + listaCalistenia.length;
    var extraCal = extrasCalistenia[indice] || {};
    definirFigura(document.getElementById('calisteniaFigura'), extraCal.wiki, extraCal.alt);
    montarExtraExercicio(document.getElementById('calisteniaExtra'), extraCal);
    var detalhes = item.series + ' de ' + (item.tipo === 'tempo' ? item.duracao + ' segundos' : item.repeticoes) + ' · descanso de ' + item.descanso + 's';
    document.getElementById('calisteniaDetalhes').textContent = detalhes;
    var legenda = document.getElementById('calisteniaLegendaTemporizador');
    if(item.tipo === 'tempo'){
      legenda.textContent = 'Tempo do exercício';
      temporizadorCalistenia.definirDuracao(item.duracao);
    } else {
      legenda.textContent = 'Descanso entre séries';
      temporizadorCalistenia.definirDuracao(item.descanso);
    }
  }

  document.getElementById('calisteniaAnterior').addEventListener('click', function(){
    mostrarCalistenia((calisteniaIndice - 1 + listaCalistenia.length) % listaCalistenia.length);
  });
  document.getElementById('calisteniaProximo').addEventListener('click', function(){
    mostrarCalistenia((calisteniaIndice + 1) % listaCalistenia.length);
  });
  mostrarCalistenia(0);

  var nomesCasos = {
    queimadura: 'Queimadura na cozinha', corte: 'Corte no dedo', febre: 'Febre em casa',
    engasgo: 'Engasgo', convulsao: 'Convulsão', desmaio: 'Desmaio',
    sangramento: 'Sangramento intenso', fratura: 'Torção no tornozelo',
    cafeina: 'Overdose de cafeína', intoxicacao: 'Intoxicação alimentar',
    enxaqueca: 'Dor de cabeça forte', insolacao: 'Insolação no calor'
  };
  var ordemCasos = ['queimadura', 'corte', 'febre', 'engasgo', 'convulsao', 'desmaio', 'sangramento', 'fratura', 'cafeina', 'intoxicacao', 'enxaqueca', 'insolacao'];
  var iconesCasos = {
    queimadura: '🔥', corte: '🩹', febre: '🌡️', engasgo: '🫁',
    convulsao: '⚡', desmaio: '💫', sangramento: '🩸', fratura: '🦴',
    cafeina: '☕', intoxicacao: '🤢', enxaqueca: '🤕', insolacao: '🥵'
  };

  function renderizarAnelProgresso(dados){
    var anel = document.getElementById('progressoAnelPreenchimento');
    var numero = document.getElementById('progressoAnelNumero');
    var r = 86;
    var circunferencia = 2 * Math.PI * r;
    anel.style.strokeDasharray = circunferencia;

    var casosCompletos = ordemCasos.filter(function(c){ return dados.casos[c] && dados.casos[c].completo; }).length;
    var pctCasos = casosCompletos / ordemCasos.length;
    var pctCorpo = dados.conteudos.corpo.partes.length / 8;
    var pctAlimentacao = dados.conteudos.alimentacao.grupos.length / 5;
    var pctSaudeMental = dados.conteudos.saudeMental.visitado ? 1 : 0;
    var pctExercicios = dados.conteudos.exercicios.visitado ? 1 : 0;
    var pctVideo = dados.conteudos.video.concluido ? 1 : (dados.conteudos.video.iniciado ? 0.5 : 0);

    var media = (pctCasos + pctCorpo + pctAlimentacao + pctSaudeMental + pctExercicios + pctVideo) / 6;
    var pct = Math.round(media * 100);
    anel.style.strokeDashoffset = circunferencia * (1 - media);
    numero.textContent = pct + '%';
  }

  function renderizarProgresso(){
    var dados = obterProgresso();
    if(!dados.conteudos) dados.conteudos = JSON.parse(JSON.stringify(progressoPadrao.conteudos));

    renderizarAnelProgresso(dados);

    var proximo = null;
    var pioresErros = null;
    ordemCasos.forEach(function(chave){
      var caso = dados.casos[chave];
      if(!proximo && !(caso && caso.completo)){ proximo = chave; }
      if(caso && caso.erros > 0 && (!pioresErros || caso.erros > dados.casos[pioresErros].erros)){ pioresErros = chave; }
    });
    var sugestao = document.getElementById('progressoSugestao');
    var htmlSugestao = proximo
      ? '💡 Próximo caso sugerido: <strong>' + iconesCasos[proximo] + ' ' + nomesCasos[proximo] + '</strong>'
      : '🎉 Você concluiu todos os casos! Que tal revisar no Guia rápido?';
    if(pioresErros){
      htmlSugestao += '<br>📌 Onde você mais errou: <strong>' + nomesCasos[pioresErros] + '</strong> (' + dados.casos[pioresErros].erros + ' erro(s))';
    }
    htmlSugestao += '<br><button class="botao botao-primario" id="botaoSugestao">' + (proximo ? 'Jogar agora' : 'Abrir guia rápido') + '</button>';
    sugestao.innerHTML = htmlSugestao;
    document.getElementById('botaoSugestao').addEventListener('click', function(){
      mostrarTela(proximo ? 'tela-historia-' + proximo : 'tela-guia');
    });

    var casosCompletos = 0, casosIniciados = 0, totalErros = 0;
    ordemCasos.forEach(function(chave){
      var caso = dados.casos[chave];
      if(caso){
        if(caso.completo){ casosCompletos++; }
        if(caso.vezesIniciado > 0){ casosIniciados++; }
        totalErros += caso.erros || 0;
      }
    });

    var resumoEl = document.getElementById('progressoResumo');
    resumoEl.innerHTML = '';
    [
      { icone: '🏆', numero: casosCompletos + '/' + ordemCasos.length, legenda: 'Casos completos' },
      { icone: '▶️', numero: casosIniciados + '/' + ordemCasos.length, legenda: 'Casos iniciados' },
      { icone: '❌', numero: totalErros, legenda: 'Erros no total' },
      { icone: '🫀', numero: dados.conteudos.corpo.partes.length + '/8', legenda: 'Partes do corpo vistas' },
      { icone: '🍎', numero: dados.conteudos.alimentacao.grupos.length + '/5', legenda: 'Grupos alimentares vistos' },
      { icone: '🌬️', numero: dados.conteudos.saudeMental.respiracoes, legenda: 'Respirações guiadas feitas' }
    ].forEach(function(item){
      var div = document.createElement('div');
      div.className = 'progresso-resumo-item';
      div.innerHTML = '<span class="progresso-resumo-icone">' + item.icone + '</span><span class="progresso-resumo-numero">' + item.numero + '</span><span class="progresso-resumo-legenda">' + item.legenda + '</span>';
      resumoEl.appendChild(div);
    });

    var casosEl = document.getElementById('progressoCasos');
    casosEl.innerHTML = '';
    ordemCasos.forEach(function(chave){
      var caso = dados.casos[chave] || { vezesIniciado: 0, erros: 0, listaErros: [], completo: false, vezesCompletado: 0 };
      var statusClasse = caso.completo ? 'completo' : (caso.vezesIniciado > 0 ? 'andamento' : 'nao-jogado');
      var statusTexto = caso.completo ? '✅ Completo' : (caso.vezesIniciado > 0 ? '▶️ Em andamento' : '⬜ Não jogado');
      var div = document.createElement('div');
      div.className = 'progresso-caso-item';
      var html = '<div class="progresso-caso-cabecalho"><span><span class="progresso-caso-icone">' + iconesCasos[chave] + '</span>' + nomesCasos[chave] + '</span><span class="progresso-caso-status ' + statusClasse + '">' + statusTexto + '</span></div>';
      html += '<div class="progresso-mini-barra-fundo"><div class="progresso-mini-barra-preenchimento" style="width:' + (caso.completo ? 100 : (caso.vezesIniciado > 0 ? 50 : 0)) + '%"></div></div>';
      if(caso.vezesIniciado > 0){
        html += '<div class="progresso-caso-detalhe">Jogado ' + caso.vezesIniciado + ' vez(es)' + (caso.completo ? ', completado ' + caso.vezesCompletado + ' vez(es)' : '') + ' — ' + caso.erros + ' erro(s) cometido(s)</div>';
      }
      if(caso.listaErros && caso.listaErros.length > 0){
        html += '<div class="progresso-caso-erros">Últimos erros:<ul>';
        caso.listaErros.slice(-3).forEach(function(erro){ html += '<li>' + erro + '</li>'; });
        html += '</ul></div>';
      }
      div.innerHTML = html;
      casosEl.appendChild(div);
    });

    var conteudosEl = document.getElementById('progressoConteudos');
    conteudosEl.innerHTML = '';
    [
      { nome: '🎬 Vídeo de primeiros socorros', valor: dados.conteudos.video.concluido ? 'Assistido até o fim' : (dados.conteudos.video.iniciado ? 'Começou a assistir' : 'Ainda não visto') },
      { nome: '🫀 Corpo humano', valor: dados.conteudos.corpo.partes.length + ' de 8 partes exploradas' },
      { nome: '🍎 Pirâmide alimentar', valor: dados.conteudos.alimentacao.grupos.length + ' de 5 grupos explorados' },
      { nome: '🧠 Saúde mental', valor: dados.conteudos.saudeMental.visitado ? (dados.conteudos.saudeMental.respiracoes + ' respiração(ões) guiada(s) feita(s)') : 'Ainda não visitada' },
      { nome: '🏃 Exercícios físicos', valor: dados.conteudos.exercicios.visitado ? (dados.conteudos.exercicios.alongamentos + ' alongamento(s) e ' + dados.conteudos.exercicios.calistenia + ' exercício(s) de calistenia feitos') : 'Ainda não visitada' }
    ].forEach(function(item){
      var div = document.createElement('div');
      div.className = 'progresso-conteudo-item';
      div.innerHTML = '<span>' + item.nome + '</span><span class="progresso-conteudo-valor">' + item.valor + '</span>';
      conteudosEl.appendChild(div);
    });
  }

  document.getElementById('botaoZerarProgresso').addEventListener('click', function(){
    if(confirm('Tem certeza que deseja apagar todo o seu progresso salvo?')){
      zerarProgresso();
      renderizarProgresso();
    }
  });


  function fecharSobre(){ janela.classList.remove('visivel'); }
  document.getElementById('botaoXSobre').addEventListener('click', fecharSobre);
  document.addEventListener('keydown', function(evento){ if(evento.key === 'Escape'){ fecharSobre(); } });
  document.getElementById('textoVersao').textContent = window.versaoSanun;

  function atualizarGradeCasos(){
    var dados = obterProgresso();
    var concluidos = 0;
    document.querySelectorAll('#tela-casos .cartao-caso').forEach(function(cartao){
      var chave = cartao.getAttribute('data-ir').replace('tela-historia-', '');
      var caso = dados.casos[chave];
      var etiqueta = cartao.querySelector('.etiqueta-caso');
      etiqueta.className = 'etiqueta-caso';
      if(caso && caso.completo){
        etiqueta.textContent = '✅ Concluído';
        etiqueta.classList.add('concluido');
        concluidos++;
      } else if(caso && caso.vezesIniciado > 0){
        etiqueta.textContent = '▶️ Em andamento';
        etiqueta.classList.add('andamento');
      } else {
        etiqueta.textContent = 'Novo';
      }
    });
    document.getElementById('casosResumo').textContent = concluidos + ' de ' + ordemCasos.length + ' casos concluídos — toque em um paciente para ajudar.';
  }

  function normalizarTexto(texto){
    return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function criarListaDeTextos(itens){
    var lista = document.createElement('ul');
    itens.forEach(function(texto){
      var li = document.createElement('li');
      li.textContent = texto;
      lista.appendChild(li);
    });
    return lista;
  }

  function construirGuia(){
    var lista = document.getElementById('guiaLista');
    lista.innerHTML = '';
    ordemCasos.forEach(function(chave){
      var historia = document.getElementById('tela-historia-' + chave);
      var final = document.getElementById('tela-final-' + chave);
      if(!historia || !final) return;
      var sinais = Array.prototype.map.call(historia.querySelectorAll('.bloco-info.sintomas li'), function(li){ return li.textContent; });
      var passos = Array.prototype.map.call(final.querySelectorAll('.lista-recapitulacao li'), function(li){ return li.textContent; });
      var alertas = Array.prototype.map.call(historia.querySelectorAll('.bloco-info.alerta .lista-alerta li'), function(li){ return li.textContent; });

      var detalhes = document.createElement('details');
      detalhes.className = 'guia-item';
      detalhes.setAttribute('data-busca', normalizarTexto(nomesCasos[chave] + ' ' + sinais.join(' ') + ' ' + passos.join(' ') + ' ' + alertas.join(' ')));

      var resumo = document.createElement('summary');
      resumo.textContent = iconesCasos[chave] + ' ' + nomesCasos[chave];
      detalhes.appendChild(resumo);

      var conteudo = document.createElement('div');
      conteudo.className = 'guia-conteudo';
      var tituloSinais = document.createElement('h4');
      tituloSinais.textContent = 'Como reconhecer';
      var tituloPassos = document.createElement('h4');
      tituloPassos.textContent = 'O que fazer';
      var botaoPraticar = document.createElement('button');
      botaoPraticar.className = 'botao botao-secundario';
      botaoPraticar.style.marginTop = '14px';
      botaoPraticar.textContent = 'Praticar este caso';
      botaoPraticar.addEventListener('click', function(){ mostrarTela('tela-historia-' + chave); });

      conteudo.appendChild(tituloSinais);
      conteudo.appendChild(criarListaDeTextos(sinais));
      conteudo.appendChild(tituloPassos);
      conteudo.appendChild(criarListaDeTextos(passos));
      if(alertas.length){
        var tituloAlertas = document.createElement('h4');
        tituloAlertas.textContent = 'Quando procurar ajuda';
        conteudo.appendChild(tituloAlertas);
        conteudo.appendChild(criarListaDeTextos(alertas));
      }
      conteudo.appendChild(botaoPraticar);
      detalhes.appendChild(conteudo);
      lista.appendChild(detalhes);
    });

    var vazio = document.createElement('p');
    vazio.className = 'guia-vazio';
    vazio.id = 'guiaVazio';
    vazio.hidden = true;
    vazio.textContent = 'Nenhuma situação encontrada. Tente outra palavra.';
    lista.appendChild(vazio);
  }

  document.getElementById('guiaBusca').addEventListener('input', function(evento){
    var consulta = normalizarTexto(evento.target.value.trim());
    var encontrados = 0;
    document.querySelectorAll('#guiaLista .guia-item').forEach(function(item){
      var combina = item.getAttribute('data-busca').indexOf(consulta) !== -1;
      item.hidden = !combina;
      if(combina){ encontrados++; }
    });
    document.getElementById('guiaVazio').hidden = encontrados > 0;
  });

  registrarReinicioTela('tela-jogo-remedio', reiniciarJogoRemedio);
  registrarReinicioTela('tela-jogo-faixa', reiniciarJogoFaixa);
  registrarReinicioTela('tela-jogo-fratura-tala', reiniciarJogoTala);
  registrarReinicioTela('tela-jogo-insolacao-termometro', reiniciarTermometro);
  construirGuia();

})();
