let filtroAtivo = "all";

function mostrarModo(modo) {
  const modos = {
    criar: "modoCriar",
    editar: "modoEditar",
    deletar: "modoDeletar",
  };

  Object.entries(modos).forEach(([nome, idElemento]) => {
    document.getElementById(idElemento).hidden = nome !== modo;
  });

  document.querySelectorAll(".mode-button").forEach((botao) => {
    botao.classList.toggle("active", botao.dataset.mode === modo);
  });

  document.getElementById("resultado").innerText = "";

  if (modo === "editar") {
    document.getElementById("camposEdicao").hidden = true;
    document.getElementById("idEditar").value = "";
    document.getElementById("idEditar").readOnly = false;
  }

  if (modo === "deletar") {
    document.getElementById("idDeletar").value = "";
  }
}

async function criar() {
  const id = document.getElementById("id").value.trim();
  const produto = document.getElementById("produto").value.trim();
  const tipoMovimentacao = document.getElementById("tipoMovimentacao").value;
  const quantidade = Number(document.getElementById("quantidade").value);
  const responsavel = document.getElementById("responsavel").value.trim();

  const resultado = document.getElementById("resultado");

  try {
    const response = await fetch("http://localhost:3000/api/v1/produto", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id,
        produto,
        tipoMovimentacao,
        quantidade,
        responsavel,
      }),
    });
    const data = await response.json();

    if (!response.ok) {
      resultado.innerText = data.message;
      return;
    }

    resultado.innerText = data.message;
    document.getElementById("id").value = "";
    document.getElementById("produto").value = "";
    document.getElementById("tipoMovimentacao").value = "E";
    document.getElementById("quantidade").value = "";
    document.getElementById("responsavel").value = "";
    await buscarTodos(filtroAtivo, false);
  } catch {
    resultado.innerText = "Não foi possível conectar ao servidor.";
  }
}

async function carregarProduto() {
  const id = document.getElementById("idEditar").value.trim();
  const resultado = document.getElementById("resultado");
  const camposEdicao = document.getElementById("camposEdicao");

  camposEdicao.hidden = true;
  if (!id) {
    resultado.innerText = "Informe o ID do produto que deseja editar.";
    return;
  }

  try {
    const response = await fetch(
      `http://localhost:3000/api/v1/produto/${encodeURIComponent(id)}`,
    );
    const data = await response.json();

    if (!response.ok) {
      resultado.innerText = data.message;
      return;
    }

    document.getElementById("produtoEditar").value = data.produto.produto;
    document.getElementById("tipoMovimentacaoEditar").value =
      data.produto.tipoMovimentacao;
    document.getElementById("quantidadeEditar").value = data.produto.quantidade;
    document.getElementById("responsavelEditar").value =
      data.produto.responsavel;
    document.getElementById("idEditar").readOnly = true;
    camposEdicao.hidden = false;
    resultado.innerText = "Produto carregado. Altere os campos desejados.";
  } catch {
    resultado.innerText = "Não foi possível carregar o produto.";
  }
}

async function alterar() {
  const id = document.getElementById("idEditar").value.trim();
  const resultado = document.getElementById("resultado");

  if (!id || document.getElementById("camposEdicao").hidden) {
    resultado.innerText = "Carregue um produto antes de salvar alterações.";
    return;
  }

  const dadosProduto = {
    produto: document.getElementById("produtoEditar").value.trim(),
    tipoMovimentacao: document.getElementById("tipoMovimentacaoEditar").value,
    quantidade: Number(document.getElementById("quantidadeEditar").value),
    responsavel: document.getElementById("responsavelEditar").value.trim(),
  };

  try {
    const response = await fetch(
      `http://localhost:3000/api/v1/produto/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(dadosProduto),
      },
    );
    const data = await response.json();

    resultado.innerText = data.message;
    if (response.ok) {
      document.getElementById("idEditar").readOnly = false;
      document.getElementById("camposEdicao").hidden = true;
      await buscarTodos(filtroAtivo, false);
    }
  } catch {
    resultado.innerText = "Não foi possível atualizar o produto.";
  }
}

async function deletar() {
  const id = document.getElementById("idDeletar").value.trim();
  const resultado = document.getElementById("resultado");

  if (!id) {
    resultado.innerText = "Informe o ID do produto que deseja deletar.";
    return;
  }

  try {
    const response = await fetch(
      `http://localhost:3000/api/v1/produto/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
    const data = await response.json();

    resultado.innerText = data.message;
    if (response.ok) {
      document.getElementById("idDeletar").value = "";
      await buscarTodos(filtroAtivo, false);
    }
  } catch {
    resultado.innerText = "Não foi possível deletar o produto.";
  }
}

function renderizarSaldoEstoque(produtos) {
  const lista = document.getElementById("listaEstoque");
  const mensagem = document.getElementById("stockMessage");
  const saldos = new Map();

  produtos.forEach((produto) => {
    const nome = typeof produto.produto === "string" ? produto.produto.trim() : "";
    if (!nome) {
      return;
    }

    const chave = nome.toLowerCase();
    const saldoAtual = saldos.get(chave) || { produto: nome, quantidade: 0 };
    const quantidade = Number(produto.quantidade) || 0;
    saldoAtual.quantidade +=
      produto.tipoMovimentacao === "E" ? quantidade : -quantidade;
    saldos.set(chave, saldoAtual);
  });

  lista.replaceChildren();
  const produtosComSaldo = Array.from(saldos.values());
  if (produtosComSaldo.length === 0) {
    mensagem.innerText = "Nenhum produto cadastrado no estoque.";
    return;
  }

  mensagem.innerText = `${produtosComSaldo.length} produto(s) no estoque`;
  produtosComSaldo.forEach(({ produto, quantidade }) => {
    const item = document.createElement("li");
    item.className = "stock-item";

    const nome = document.createElement("strong");
    nome.textContent = produto;

    const saldo = document.createElement("span");
    saldo.className =
      quantidade > 0
        ? "stock-amount available"
        : quantidade < 0
          ? "stock-amount negative"
          : "stock-amount empty";
    saldo.textContent = `${quantidade} unidade(s)`;

    const status = document.createElement("p");
    status.className = "stock-status";
    status.textContent =
      quantidade > 0
        ? "Disponível"
        : quantidade < 0
          ? "Saldo negativo: verifique as movimentações"
          : "Sem estoque";

    item.append(nome, saldo, status);
    lista.appendChild(item);
  });
}

async function buscarPorId() {
  const id = document.getElementById("idBuscar").value.trim();
  const resultado = document.getElementById("resultadoBuscaId");
  const mensagem = document.getElementById("mensagemBuscaId");

  resultado.hidden = false;
  [
    "buscaIdValor",
    "buscaProdutoValor",
    "buscaTipoValor",
    "buscaQuantidadeValor",
    "buscaResponsavelValor",
  ].forEach((idCampo) => {
    document.getElementById(idCampo).textContent = "";
  });

  if (!id) {
    mensagem.innerText = "Informe o ID do produto que deseja buscar.";
    return;
  }

  mensagem.innerText = "Buscando produto...";
  try {
    const response = await fetch(
      `http://localhost:3000/api/v1/produto/${encodeURIComponent(id)}`,
    );
    const data = await response.json();
    if (!response.ok) {
      mensagem.innerText = data.message;
      return;
    }

    const produto = data.produto;
    document.getElementById("buscaIdValor").textContent = produto.id;
    document.getElementById("buscaProdutoValor").textContent = produto.produto;
    document.getElementById("buscaTipoValor").textContent =
      produto.tipoMovimentacao === "E" ? "Entrada" : "Saída";
    document.getElementById("buscaQuantidadeValor").textContent =
      `${produto.quantidade} unidade(s)`;
    document.getElementById("buscaResponsavelValor").textContent =
      produto.responsavel;
    mensagem.innerText = "Produto encontrado.";
  } catch {
    mensagem.innerText = "Não foi possível buscar o produto.";
  }
}

async function buscarTodos(filtro = filtroAtivo, abrirVisaoEstoque = true) {
  const lista = document.getElementById("listaUsuarios");
  const mensagem = document.getElementById("chartMessage");
  filtroAtivo = filtro;

  if (abrirVisaoEstoque) {
    document.getElementById("visaoEstoque").hidden = false;
    document.querySelector(".workspace").classList.remove("chart-hidden");
  }

  document.querySelectorAll(".chart-filter").forEach((botao) => {
    botao.classList.toggle("active", botao.dataset.filter === filtro);
  });

  try {
    const response = await fetch("http://localhost:3000/api/v1/produtos");
    const data = await response.json();

    renderizarSaldoEstoque(data.produtos);
    lista.innerHTML = "";
    const produtos = data.produtos.filter(
      (produto) => filtro === "all" || produto.tipoMovimentacao === filtro,
    );

    mensagem.innerText = `${produtos.length} movimentação(ões)`;
    const maiorQuantidade = Math.max(
      1,
      ...produtos.map((produto) => Number(produto.quantidade) || 0),
    );

    produtos.forEach((produto) => {
      const entrada = produto.tipoMovimentacao === "E";
      const quantidade = Number(produto.quantidade) || 0;
      const li = document.createElement("li");
      li.className = "chart-item";

      const cabecalho = document.createElement("div");
      cabecalho.className = "chart-item-header";

      const nome = document.createElement("strong");
      nome.textContent = `${produto.produto} (ID: ${produto.id})`;

      const tipo = document.createElement("span");
      tipo.className = `movement-tag ${entrada ? "entry" : "exit"}`;
      tipo.textContent = entrada ? "Entrada" : "Saída";
      cabecalho.append(nome, tipo);

      const detalhe = document.createElement("p");
      detalhe.className = "chart-item-detail";
      detalhe.textContent = `Responsável: ${produto.responsavel}`;

      const valor = document.createElement("div");
      valor.className = "chart-item-value";
      valor.textContent = `${quantidade} unidade(s)`;

      const trilho = document.createElement("div");
      trilho.className = "chart-track";
      trilho.setAttribute("aria-label", `${quantidade} unidades`);

      const barra = document.createElement("div");
      barra.className = `chart-bar ${entrada ? "entry" : "exit"}`;
      barra.style.width = `${(quantidade / maiorQuantidade) * 100}%`;
      trilho.appendChild(barra);

      li.append(cabecalho, detalhe, valor, trilho);
      lista.appendChild(li);
    });
  } catch {
    lista.innerHTML = "";
    mensagem.innerText = "Não foi possível buscar as movimentações.";
    document.getElementById("listaEstoque").replaceChildren();
    document.getElementById("stockMessage").innerText =
      "Não foi possível carregar o saldo do estoque.";
  }
}

document.getElementById("idBuscar").addEventListener("keydown", (evento) => {
  if (evento.key === "Enter") {
    evento.preventDefault();
    buscarPorId();
  }
});

buscarTodos(filtroAtivo, false);
