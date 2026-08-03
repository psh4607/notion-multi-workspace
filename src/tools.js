export function createNotionTools({ workspaces, clientFactory }) {
  const clients = new Map(
    workspaces.map((workspace) => [
      workspace.alias,
      clientFactory({ auth: workspace.token }),
    ]),
  );

  function selectClients(workspaceAliases) {
    const aliases = workspaceAliases?.length
      ? workspaceAliases
      : workspaces.map(({ alias }) => alias);

    return aliases.map((alias) => {
      const client = clients.get(alias);
      if (!client) {
        throw new Error(`Unknown workspace alias: ${alias}`);
      }
      return { alias, client };
    });
  }

  return {
    list_workspaces: async () => ({
      workspaces: workspaces.map(({ alias }) => ({ alias })),
    }),
    search: async ({ query, workspaceAliases }) => {
      const selected = selectClients(workspaceAliases);
      const settled = await Promise.allSettled(
        selected.map(async ({ alias, client }) => ({
          alias,
          response: await client.search({ query }),
        })),
      );

      const results = [];
      const errors = [];
      settled.forEach((outcome, index) => {
        const workspaceAlias = selected[index].alias;
        if (outcome.status === "rejected") {
          errors.push({ workspaceAlias, message: String(outcome.reason?.message ?? outcome.reason) });
          return;
        }
        for (const item of outcome.value.response.results ?? []) {
          results.push({ workspaceAlias, item });
        }
      });

      return { results, errors };
    },
    fetch: async ({ workspaceAlias, pageId }) => {
      if (!workspaceAlias) {
        throw new Error("workspaceAlias is required");
      }
      const [{ client }] = selectClients([workspaceAlias]);
      const item = await client.fetch({ pageId });
      return { workspaceAlias, item };
    },
  };
}
