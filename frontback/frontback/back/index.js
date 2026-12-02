import cors from "cors";
import express from "express";
import db from "./repository/index.js";

const app = express();
app.use(express.json());
app.use(cors());

function validarDadosProduto(dados) {
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
    return { erro: "Envie os dados do produto em formato JSON." };
  }

  if (typeof dados.produto !== "string" || !dados.produto.trim()) {
    return { erro: "Informe o nome do produto." };
  }

  if (!["E", "S"].includes(dados.tipoMovimentacao)) {
    return { erro: "O tipo de movimentação deve ser E (Entrada) ou S (Saída)." };
  }

  const quantidade = Number(dados.quantidade);
  if (!Number.isInteger(quantidade) || quantidade <= 0) {
    return {
      erro: "A quantidade deve ser um número inteiro maior que zero.",
    };
  }

  if (typeof dados.responsavel !== "string" || !dados.responsavel.trim()) {
    return { erro: "Informe o responsável." };
  }

  return {
    dados: {
      produto: dados.produto.trim(),
      tipoMovimentacao: dados.tipoMovimentacao,
      quantidade,
      responsavel: dados.responsavel.trim(),
    },
  };
}

function normalizarNomeProduto(nome) {
  return typeof nome === "string" ? nome.trim().toLowerCase() : "";
}

function calcularEstoqueDisponivel(nomeProduto, indiceIgnorado = -1) {
  const nomeNormalizado = normalizarNomeProduto(nomeProduto);

  return db.reduce((saldo, movimento, indice) => {
    if (
      indice === indiceIgnorado ||
      normalizarNomeProduto(movimento.produto) !== nomeNormalizado
    ) {
      return saldo;
    }

    const quantidade = Number(movimento.quantidade) || 0;
    return saldo + (movimento.tipoMovimentacao === "E" ? quantidade : -quantidade);
  }, 0);
}

function validarSaldoMovimento(dadosProduto, indiceIgnorado = -1) {
  if (indiceIgnorado !== -1) {
    const movimentoAtual = db[indiceIgnorado];
    const produtoMudou =
      normalizarNomeProduto(movimentoAtual.produto) !==
      normalizarNomeProduto(dadosProduto.produto);

    if (
      produtoMudou &&
      movimentoAtual.tipoMovimentacao === "E" &&
      calcularEstoqueDisponivel(movimentoAtual.produto, indiceIgnorado) < 0
    ) {
      return `Não é possível trocar o produto: as saídas registradas dependem do estoque de "${movimentoAtual.produto}".`;
    }
  }

  const estoqueAntesDaMovimentacao = calcularEstoqueDisponivel(
    dadosProduto.produto,
    indiceIgnorado,
  );
  const variacaoEstoque =
    dadosProduto.tipoMovimentacao === "E"
      ? dadosProduto.quantidade
      : -dadosProduto.quantidade;
  const estoqueDepoisDaMovimentacao =
    estoqueAntesDaMovimentacao + variacaoEstoque;

  if (estoqueDepoisDaMovimentacao < 0) {
    return `Estoque insuficiente para "${dadosProduto.produto}". Disponível: ${Math.max(
      0,
      estoqueAntesDaMovimentacao,
    )} unidade(s).`;
  }

  return null;
}

function validarExclusaoMovimento(indice) {
  const movimento = db[indice];
  if (movimento.tipoMovimentacao !== "E") {
    return null;
  }

  const saldoSemEntrada = calcularEstoqueDisponivel(movimento.produto, indice);
  if (saldoSemEntrada < 0) {
    return "Não é possível excluir esta entrada: há saídas que dependem dela.";
  }

  return null;
}

// C
app.post("/api/v1/produto", (req, res) => {
  const { id } = req.body || {};

  if (id === undefined || id === null || String(id).trim() === "") {
    return res.status(400).json({ message: "Informe o ID do produto." });
  }

  const resultado = validarDadosProduto(req.body);
  if (resultado.erro) {
    return res.status(400).json({ message: resultado.erro });
  }

  const produtoId = String(id).trim();
  if (db.some((item) => String(item.id) === produtoId)) {
    return res
      .status(409)
      .json({ message: "Já existe um produto com esse id." });
  }

  const erroEstoque = validarSaldoMovimento(resultado.dados);
  if (erroEstoque) {
    return res.status(409).json({ message: erroEstoque });
  }

  const novoProduto = {
    id: produtoId,
    ...resultado.dados,
  };
  db.push(novoProduto);

  return res.status(201).json({
    message: "Produto criado com sucesso.",
    produto: novoProduto,
  });
});

// R
app.get("/api/v1/produtos", (req, res) => {
  return res.json({ produtos: db });
});
// R
app.get("/api/v1/produto/:id", (req, res) => {
  const produto = db.find((item) => String(item.id) === req.params.id);
  if (!produto) {
    return res.status(404).json({ message: "Produto não encontrado." });
  }

  return res.json({ produto });
});
// U
app.put("/api/v1/produto/:id", (req, res) => {
  const produtoIndex = db.findIndex(
    (produto) => String(produto.id) === req.params.id,
  );

  if (produtoIndex === -1) {
    return res.status(404).json({ message: "Produto não encontrado." });
  }

  const resultado = validarDadosProduto(req.body);
  if (resultado.erro) {
    return res.status(400).json({ message: resultado.erro });
  }

  const erroEstoque = validarSaldoMovimento(resultado.dados, produtoIndex);
  if (erroEstoque) {
    return res.status(409).json({ message: erroEstoque });
  }

  db[produtoIndex] = {
    id: db[produtoIndex].id,
    ...resultado.dados,
  };

  return res.json({
    message: "Produto atualizado com sucesso.",
    produto: db[produtoIndex],
  });
});
// D
app.delete("/api/v1/produto/:id", (req, res) => {
  const produtoIndex = db.findIndex(
    (produto) => String(produto.id) === req.params.id,
  );

  if (produtoIndex === -1) {
    return res.status(404).json({ message: "Produto não encontrado." });
  }

  const erroExclusao = validarExclusaoMovimento(produtoIndex);
  if (erroExclusao) {
    return res.status(409).json({ message: erroExclusao });
  }

  const [produtoRemovido] = db.splice(produtoIndex, 1);
  return res.json({
    message: "Produto removido com sucesso.",
    produto: produtoRemovido,
  });
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`servidor rodando na porta ${port}`);
});
