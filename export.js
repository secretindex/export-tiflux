const dotenv = require("dotenv");
dotenv.config();

const createClient = require("@supabase/supabase-js").createClient;
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const buscaTickets = async () => {
  const max = 386;
  const realMax = 386;

  for (let i = 301; i <= max; i++) {
    const cpfData = await fetch(
      `https://api.tiflux.com/api/v2/tickets?filter_by=all&offset=${i}`,
      {
        method: "GET",
        headers: {
          Authorization: "Bearer " + process.env.TIFLUX_TOKEN,
        },
      },
    );

    const ticketsData = await cpfData.json();

    const { data, error } = await supabase
      .from("tiflux_tickets")
      .insert(ticketsData);

    if (error) {
      console.error("Erro ao inserir dados no Supabase:", error);
      return;
    }
  }
};

// buscaTickets();

const getTicketsLength = async () => {
  const { data: tickets, error } = await supabase
    .from("tiflux_tickets")
    .select("ticket_number")
    .range(1059, 1999);

  console.log("Total de tickets:", tickets.length);
  console.log(tickets.pop());
  console.log(tickets.shift());
};

getTicketsLength()

const buscarRespostasDosTickets = async () => {
  const { data: tickets, error: fetchError } = await supabase
    .from("tiflux_tickets")
    .select("ticket_number")
    .range(1000, 1999);

  console.log(tickets);

  if (fetchError) {
    console.error("Erro ao buscar tickets do Supabase:", fetchError);
    return;
  }

  for (const ticket of tickets) {
    const respostasData = await fetch(
      `https://api.tiflux.com/api/v2/tickets/${ticket.ticket_number}/answers`,
      {
        method: "GET",
        headers: {
          Authorization: "Bearer " + process.env.TIFLUX_TOKEN,
        },
      },
    );

    const respostasJson = await respostasData.json();

    if (respostasJson.length === 0) {
      continue;
    }

    const withFiles = respostasJson.filter((answer) => answer.files_count > 0);
    const withoutFiles = respostasJson.filter(
      (answer) => answer.files_count === 0,
    );

    for (const wFiles of withFiles) {
      // para aqueles que tem arquivos
      const respostasWithFiles = await fetch(
        `https://api.tiflux.com/api/v2/tickets/${ticket.ticket_number}/answers/${wFiles.id}`,
        {
          method: "GET",
          headers: {
            Authorization: "Bearer " + process.env.TIFLUX_TOKEN,
          },
        },
      );

      const wFilesJson = await respostasWithFiles.json();

      const realRespostas = {
        ticket_number: ticket.ticket_number,
        ...wFilesJson,
      };

      console.log(realRespostas);

      const { data, error } = await supabase
        .from("ticket_answers")
        .insert(realRespostas);

      if (error) {
        console.error(
          `Erro ao inserir respostas do ticket ${ticket.ticket_number}:`,
          error,
        );

        continue;
      }
      await sleep(200);
    }

    const resposeWithTicketNumber = withoutFiles.map((resposta) => ({
      ticket_number: ticket.ticket_number,
      ...resposta,
    }));

    const { data, error } = await supabase
      .from("ticket_answers")
      .insert(resposeWithTicketNumber);
    if (error) {
      console.error(
        `Erro ao inserir respostas do ticket ${ticket.ticket_number}:`,
        error,
      );
      return;
    }
    await sleep(200); // Aguardar 200ms entre as requisições
  }

  console.log("Todas as respostas dos tickets foram processadas.");
};

buscarRespostasDosTickets();
