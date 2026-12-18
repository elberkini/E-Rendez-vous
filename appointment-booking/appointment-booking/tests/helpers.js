const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");

const projectDir = path.resolve(__dirname, "..");
const jsDir = path.join(projectDir, "js");

function createPage(fileName, search = "") {
  const html = fs.readFileSync(path.join(projectDir, fileName), "utf8");
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: `https://example.test/${fileName}${search}`,
  });
  const { document } = dom.window;
  const readyHandlers = [];
  const addEventListener = document.addEventListener.bind(document);
  document.addEventListener = (type, listener, options) => {
    if (type === "DOMContentLoaded") {
      readyHandlers.push(listener);
      return;
    }
    return addEventListener(type, listener, options);
  };

  const alerts = [];
  dom.window.alert = (message) => alerts.push(message);
  dom.window.confirm = () => true;
  dom.window.console.log = () => {};
  dom.window.console.error = () => {};
  dom.window.console.warn = () => {};

  return {
    dom,
    alerts,
    readyHandlers,
    async runReady() {
      for (const handler of readyHandlers) {
        await handler.call(document, new dom.window.Event("DOMContentLoaded"));
      }
    },
    loadScript(fileName) {
      const source = fs.readFileSync(path.join(jsDir, fileName), "utf8");
      vm.runInContext(source, dom.getInternalVMContext(), { filename: fileName });
    },
    get(name) {
      return vm.runInContext(name, dom.getInternalVMContext());
    },
    set(name, value) {
      dom.window[name] = value;
      vm.runInContext(`${name} = window[${JSON.stringify(name)}]`, dom.getInternalVMContext());
    },
    close() {
      dom.window.close();
    },
  };
}

function createSupabase({ tables = {}, rpc = {}, queryResponder } = {}) {
  const store = Object.fromEntries(
    Object.entries(tables).map(([name, rows]) => [name, rows.map((row) => ({ ...row }))]),
  );
  const calls = [];

  function from(table) {
    const query = {
      table,
      action: "select",
      values: null,
      filters: [],
      sort: null,
      select() {
        return this;
      },
      order(column) {
        this.sort = column;
        return this;
      },
      eq(column, value) {
        this.filters.push([column, value]);
        return this;
      },
      update(values) {
        this.action = "update";
        this.values = values;
        return this;
      },
      insert(values) {
        this.action = "insert";
        this.values = values;
        return this;
      },
      delete() {
        this.action = "delete";
        return this;
      },
      then(resolve, reject) {
        const execute = async () => {
          const call = {
            table: this.table,
            action: this.action,
            values: this.values,
            filters: this.filters,
          };
          calls.push(call);
          if (queryResponder) {
            const result = await queryResponder(call, store);
            if (result) return result;
          }

          const rows = store[table] || (store[table] = []);
          const matches = (row) => this.filters.every(([key, value]) => row[key] === value);
          if (this.action === "select") {
            let data = rows.filter(matches);
            if (this.sort) data = [...data].sort((a, b) => String(a[this.sort]).localeCompare(String(b[this.sort])));
            return { data, error: null };
          }
          if (this.action === "update") {
            const data = rows.filter(matches);
            data.forEach((row) => Object.assign(row, this.values));
            return { data, error: null };
          }
          if (this.action === "insert") {
            const values = Array.isArray(this.values) ? this.values : [this.values];
            rows.push(...values);
            return { data: values, error: null };
          }
          const remaining = rows.filter((row) => !matches(row));
          store[table] = remaining;
          return { data: null, error: null };
        };
        return execute().then(resolve, reject);
      },
    };
    return query;
  }

  return {
    calls,
    store,
    client: {
      from,
      rpc: async (name, args) => {
        calls.push({ rpc: name, args });
        const result = rpc[name];
        return typeof result === "function" ? result(args, store) : result || { data: null, error: null };
      },
      auth: {
        async signUp(credentials) {
          calls.push({ rpc: "signUp", credentials });
          const result = rpc.signUp;
          return typeof result === "function"
            ? result(credentials)
            : result || { data: { user: { id: "new-user" }, session: null }, error: null };
        },
        async getSession() {
          return { data: { session: { user: { id: "test-user" } } } };
        },
        async signInWithPassword(credentials) {
          return rpc.signInWithPassword
            ? rpc.signInWithPassword(credentials)
            : { data: { user: { id: "test-user" } }, error: null };
        },
        async signOut() {
          calls.push({ rpc: "signOut" });
          return { error: null };
        },
      },
    },
  };
}

function useSupabase(page, options) {
  const supabase = createSupabase(options);
  page.dom.window.supabaseClient = supabase.client;
  return supabase;
}

function waitForDom() {
  return new Promise((resolve) => setImmediate(resolve));
}

module.exports = { createPage, createSupabase, useSupabase, waitForDom };
