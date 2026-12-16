(function () {
  var $ = function (id) { return document.getElementById(id); };
  var brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  var pctFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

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

  function atualizar() {
    var r = calcular({
      preco: num('preco'), desconto: num('desconto'), descTipo: $('descTipo').value,
      custo: num('custo'), imposto: num('imposto'), afiliado: num('afiliado'),
      frete: $('frete').checked, novo: $('novo').checked
    });
    $('r-liq').textContent = brl.format(r.liq);
    $('r-pct').textContent = pctFmt.format(r.comPct * 100) + '%';
    $('r-com').textContent = '- ' + brl.format(r.com);
    $('r-fixa').textContent = '- ' + brl.format(r.fixa);
    $('r-frete').textContent = '- ' + brl.format(r.frete);
    $('r-afi').textContent = '- ' + brl.format(r.afi);
    $('r-rep').textContent = brl.format(r.rep);
    $('r-custo').textContent = '- ' + brl.format(r.custo);
    $('r-imp').textContent = '- ' + brl.format(r.imp);
    $('r-lucro').textContent = brl.format(r.lucro);
    $('r-margem').textContent = pctFmt.format(r.margem) + '%';
    var cls = r.lucro >= 0 ? 'pos' : 'neg';
    $('r-lucro').className = cls;
    $('r-margem').className = cls;
    var avisos = [];
    if (r.lucro < 0) avisos.push('Atenção: neste preço você teria prejuízo por unidade.');
    if ($('novo').checked && r.liq > 0) avisos.push('Isenção de 60 dias ativa: 0% de comissão (teto de R$ 17.000 por loja mediante missão na Central do Vendedor); a taxa fixa por item continua sendo cobrada.');
    $('aviso').textContent = avisos.join(' ');
  }

  document.querySelectorAll('#f input, #f select').forEach(function (el) {
    el.addEventListener('input', atualizar);
    el.addEventListener('change', atualizar);
  });
  atualizar();
})();
