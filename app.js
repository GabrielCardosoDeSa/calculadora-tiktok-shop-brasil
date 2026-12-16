(function () {
  var $ = function (id) { return document.getElementById(id); };
  var brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  var pctFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
  var pctInt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  var pulseTimer = null;

  function num(id) {
    var v = parseFloat($(id).value);
    return isFinite(v) && v > 0 ? v : 0;
  }

  function moeda(v) {
    return Math.round((v + Number.EPSILON) * 100) / 100;
  }

  // Regras vigentes na Central do Vendedor do TikTok Shop Brasil (desde 15/07/2026).
  var REGRAS = { limite: 50, abaixo: { pct: 0.10, fixa: 4 }, acima: { pct: 0.06, fixa: 6 }, frete: { pct: 0.06, teto: 50 } };

  function calcular(e) {
    var desconto = e.descTipo === 'pct' ? e.preco * Math.min(e.desconto, 100) / 100 : e.desconto;
    var liq = moeda(Math.max(e.preco - desconto, 0));
    var faixa = liq < REGRAS.limite ? REGRAS.abaixo : REGRAS.acima;
    var comPct = e.novo ? 0 : faixa.pct;
    var r = { liq: liq, comPct: comPct };
    r.com = moeda(liq * comPct);
    r.fixa = liq > 0 ? faixa.fixa : 0;
    r.frete = e.frete ? moeda(Math.min(liq * REGRAS.frete.pct, REGRAS.frete.teto)) : 0;
    r.afi = moeda(liq * e.afiliado / 100);
    r.rep = moeda(liq - r.com - r.fixa - r.frete - r.afi);
    r.custo = moeda(e.custo);
    r.imp = moeda(liq * e.imposto / 100);
    r.lucro = moeda(r.rep - r.custo - r.imp);
    r.margem = liq > 0 ? r.lucro / liq * 100 : 0;
    return r;
  }

  function sincronizarChips(precoAtual) {
    var chips = document.querySelectorAll('.preset-chip');
    chips.forEach(function (btn) {
      var alvo = parseFloat(btn.getAttribute('data-preco'));
      btn.classList.toggle('is-active', Math.abs(precoAtual - alvo) < 0.005);
    });
  }

  function animarHero() {
    var box = $('heroBox');
    if (!box) return;
    box.classList.add('is-updating');
    clearTimeout(pulseTimer);
    pulseTimer = setTimeout(function () {
      box.classList.remove('is-updating');
    }, 170);
  }

  function atualizar(interativo) {
    var entrada = {
      preco: num('preco'), desconto: num('desconto'), descTipo: $('descTipo').value,
      custo: num('custo'), imposto: num('imposto'), afiliado: num('afiliado'),
      frete: $('frete').checked, novo: $('novo').checked
    };
    var r = calcular(entrada);

    $('r-liq').textContent = brl.format(r.liq);
    $('r-pct').textContent = pctFmt.format(r.comPct * 100) + '%';
    $('r-com').textContent = '- ' + brl.format(r.com);
    $('r-fixa').textContent = '- ' + brl.format(r.fixa);
    $('r-frete').textContent = '- ' + brl.format(r.frete);
    $('r-afi').textContent = '- ' + brl.format(r.afi);
    $('r-rep').textContent = brl.format(r.rep);
    if ($('r-rep-tab')) $('r-rep-tab').textContent = brl.format(r.rep);
    $('r-custo').textContent = '- ' + brl.format(r.custo);
    $('r-imp').textContent = '- ' + brl.format(r.imp);

    var lucroTxt = brl.format(r.lucro);
    var margemTxt = pctFmt.format(r.margem) + '%';
    $('r-lucro').textContent = lucroTxt;
    $('r-margem').textContent = margemTxt;
    if ($('r-lucro-tab')) $('r-lucro-tab').textContent = lucroTxt;

    var cls = r.lucro >= 0 ? 'pos' : 'neg';
    $('r-lucro').className = cls;
    $('r-margem').className = cls;
    if ($('r-lucro-tab')) $('r-lucro-tab').className = cls;

    if ($('r-lucro-mob')) {
      $('r-lucro-mob').textContent = lucroTxt;
      $('r-lucro-mob').className = cls;
    }
    if ($('r-margem-mob')) {
      $('r-margem-mob').textContent = margemTxt;
      $('r-margem-mob').className = 'sticky-pill ' + cls;
    }

    var taxasTotal = moeda(r.com + r.fixa + r.frete + r.afi);
    if ($('r-taxas-total')) {
      $('r-taxas-total').textContent = '- ' + brl.format(taxasTotal);
    }

    if ($('r-faixa-badge')) {
      if (entrada.novo && r.liq > 0) {
        $('r-faixa-badge').textContent = 'Isenção 60d (0% + R$ ' + r.fixa + ')';
      } else if (r.liq < REGRAS.limite) {
        $('r-faixa-badge').textContent = 'Faixa < R$ 50 (10% + R$ 4)';
      } else {
        $('r-faixa-badge').textContent = 'Faixa ≥ R$ 50 (6% + R$ 6)';
      }
    }

    if ($('r-status-badge')) {
      var sb = $('r-status-badge');
      if (r.liq <= 0) {
        sb.textContent = 'Informe o preço';
        sb.className = 'status-badge status-warn';
      } else if (r.lucro < 0) {
        sb.textContent = 'Prejuízo na venda';
        sb.className = 'status-badge status-bad';
      } else if (r.margem < 15) {
        sb.textContent = 'Margem apertada';
        sb.className = 'status-badge status-warn';
      } else {
        sb.textContent = 'Margem saudável';
        sb.className = 'status-badge status-good';
      }
    }

    if ($('bar-taxas') && $('bar-custos') && $('bar-lucro')) {
      var custosTotal = moeda(r.custo + r.imp);
      var pTaxas = 0, pCustos = 0, pLucro = 0;
      if (r.liq > 0) {
        var base = Math.max(r.liq, taxasTotal + custosTotal);
        pTaxas = Math.min(100, Math.max(0, taxasTotal / base * 100));
        pCustos = Math.min(100 - pTaxas, Math.max(0, custosTotal / base * 100));
        pLucro = r.lucro > 0 ? Math.max(0, 100 - pTaxas - pCustos) : 0;
      }
      $('bar-taxas').style.width = pTaxas.toFixed(1) + '%';
      $('bar-custos').style.width = pCustos.toFixed(1) + '%';
      $('bar-lucro').style.width = pLucro.toFixed(1) + '%';

      var pctTaxasReal = r.liq > 0 ? (taxasTotal / r.liq * 100) : 0;
      var pctCustosReal = r.liq > 0 ? (custosTotal / r.liq * 100) : 0;
      var pctLucroReal = r.liq > 0 ? Math.max(0, r.margem) : 0;
      if ($('leg-taxas')) $('leg-taxas').textContent = pctInt.format(pctTaxasReal) + '%';
      if ($('leg-custos')) $('leg-custos').textContent = pctInt.format(pctCustosReal) + '%';
      if ($('leg-lucro')) $('leg-lucro').textContent = (r.lucro < 0 ? '0%' : pctInt.format(pctLucroReal) + '%');
    }

    var avisos = [];
    if (r.lucro < 0) avisos.push('Atenção: neste preço você teria prejuízo por unidade.');
    if ($('novo').checked && r.liq > 0) avisos.push('Isenção de 60 dias ativa: 0% de comissão (teto de R$ 17.000 por loja mediante missão na Central do Vendedor); a taxa fixa por item continua sendo cobrada.');
    $('aviso').textContent = avisos.join(' ');

    sincronizarChips(entrada.preco);
    if (interativo === true) animarHero();
  }

  document.querySelectorAll('#f input, #f select').forEach(function (el) {
    el.addEventListener('input', function () { atualizar(true); });
    el.addEventListener('change', function () { atualizar(true); });
  });

  document.querySelectorAll('.preset-chip').forEach(function (btn) {
    btn.addEventListener('click', function () {
      $('preco').value = btn.getAttribute('data-preco');
      atualizar(true);
    });
  });

  // Detalhamento recolhível: aberto em telas grandes, recolhido no celular por padrão
  var detalhe = $('detalheTaxas');
  if (detalhe) {
    var sumSpan = detalhe.querySelector('.breakdown-summary span');
    var syncDetalheLabel = function () {
      if (sumSpan) {
        sumSpan.textContent = detalhe.open ? 'Ocultar detalhamento das taxas' : 'Ver detalhamento das taxas';
      }
    };
    if (window.matchMedia && window.matchMedia('(min-width: 860px)').matches) {
      detalhe.open = true;
    }
    syncDetalheLabel();
    detalhe.addEventListener('toggle', syncDetalheLabel);
  }

  // Alternador de tema (Escuro TikTok Studio / Claro Elegante)
  var root = document.documentElement;
  var themeBtn = $('themeToggle');
  var themeLabel = $('themeLabel');
  var metaTheme = document.querySelector('meta[name="theme-color"]');

  function aplicarTema(tema) {
    root.setAttribute('data-theme', tema);
    if (themeLabel) themeLabel.textContent = tema === 'dark' ? 'Claro' : 'Escuro';
    if (metaTheme) metaTheme.setAttribute('content', tema === 'dark' ? '#0b0d13' : '#f4f6fb');
  }

  try {
    var salvo = localStorage.getItem('calcshop_tema');
    if (salvo === 'light' || salvo === 'dark') aplicarTema(salvo);
  } catch (err) {}

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var novoTema = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      aplicarTema(novoTema);
      try { localStorage.setItem('calcshop_tema', novoTema); } catch (err) {}
    });
  }

  // Barra flutuante no celular enquanto o card de resultado não está visível
  var stickyBar = $('stickyBar');
  var resultCard = $('resultado');
  if (stickyBar && resultCard && 'IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (entries) {
      var visivel = entries[0].isIntersecting;
      stickyBar.classList.toggle('is-visible', !visivel);
      stickyBar.setAttribute('aria-hidden', visivel ? 'true' : 'false');
    }, { threshold: 0.15 });
    obs.observe(resultCard);
  }

  atualizar(false);
})();
