import { AsyncLocalStorage } from "async_hooks"
import { LSP } from "@/lsp"
import { MCP } from "@/mcp"
import { Config } from "@/config/config"
import { Bus } from "@/bus"
import { SessionStatus } from "@/session/status"
import { SessionID } from "@/session/schema"
import { Log } from "@/util/log"
import { Filesystem } from "@/util/filesystem"
import { Project } from "@/project/project"
import { WorkspaceID } from "@/control-plane/schema"
import { Instance } from "@/project/instance"
import { WorkspaceContext } from "@/control-plane/workspace-context"
import { disposeInstance } from "@/effect/instance-registry"
import { State } from "@/project/state"
import { iife } from "@/util/iife"
import { GlobalBus } from "@/bus/global"

const log = Log.create({ service: "session-context" })

export interface SessionContextShape {
  sessionID: SessionID
  directory: string
  worktree: string
  project: Project.Info
  workspaceID?: WorkspaceID
  config: Config.Info
  lsp: LSP.LSPState
  mcp: MCP.MCPState
  bus: Map<string, Set<(event: any) => void>>
  status: SessionStatus.Info
}

const storage = new AsyncLocalStorage<SessionContextShape>()
const contexts = new Map<SessionID, SessionContextShape>()
const initializing = new Map<SessionID, Promise<SessionContextShape>>()

function emit(sessionID: SessionID) {
  GlobalBus.emit("event", {
    directory: sessionID,
    payload: {
      type: "session.context.disposed",
      properties: { sessionID },
    },
  })
}

export const SessionContext = {
  async create(input: {
    sessionID: SessionID
    directory: string
    workspaceID?: WorkspaceID
  }): Promise<SessionContextShape> {
    const existing = contexts.get(input.sessionID)
    if (existing) return existing

    const pending = initializing.get(input.sessionID)
    if (pending) return pending

    const task = iife(async () => {
      log.info("creating session context", { sessionID: input.sessionID })

      const { project, sandbox } = await Project.fromDirectory(input.directory)
      const worktree = sandbox

      const ctx: SessionContextShape = {
        sessionID: input.sessionID,
        directory: input.directory,
        worktree,
        project,
        workspaceID: input.workspaceID,
        config: {},
        lsp: {
          broken: new Set(),
          servers: {},
          clients: [],
          spawning: new Map(),
        },
        mcp: {
          status: {},
          clients: {},
        },
        bus: new Map(),
        status: { type: "idle" },
      }

      contexts.set(input.sessionID, ctx)

      await Instance.provide({
        directory: input.directory,
        init: async () => {
          ctx.config = await Config.get()
          ctx.lsp = await LSP.init()
          ctx.mcp = await MCP.init()
        },
        fn: () => {},
      })

      return ctx
    })

    initializing.set(input.sessionID, task)

    try {
      const result = await task
      return result
    } catch (error) {
      contexts.delete(input.sessionID)
      throw error
    } finally {
      initializing.delete(input.sessionID)
    }
  },

  get(sessionID: SessionID): SessionContextShape | undefined {
    return contexts.get(sessionID)
  },

  use(): SessionContextShape {
    const result = storage.getStore()
    if (!result) {
      throw new Error("No SessionContext in current async context")
    }
    return result
  },

  async provide<R>(sessionID: SessionID, fn: () => R): Promise<R> {
    const ctx = contexts.get(sessionID)
    if (!ctx) {
      throw new Error(`SessionContext not found: ${sessionID}`)
    }
    return storage.run(ctx, () => {
      return Instance.provide({
        directory: ctx.directory,
        fn: () => fn() as any,
      }) as any
    })
  },

  async dispose(sessionID: SessionID): Promise<void> {
    const ctx = contexts.get(sessionID)
    if (!ctx) return

    log.info("disposing session context", { sessionID })

    for (const client of ctx.lsp.clients) {
      try {
        await client.shutdown()
      } catch (e) {
        log.warn("failed to shutdown LSP client", { error: e })
      }
    }

    for (const client of Object.values(ctx.mcp.clients)) {
      try {
        await client.close()
      } catch (e) {
        log.warn("failed to close MCP client", { error: e })
      }
    }

    contexts.delete(sessionID)
    emit(sessionID)
  },

  list(): SessionID[] {
    return Array.from(contexts.keys())
  },

  has(sessionID: SessionID): boolean {
    return contexts.has(sessionID)
  },

  updateSessionID(oldID: SessionID, newID: SessionID): boolean {
    const ctx = contexts.get(oldID)
    if (!ctx) return false
    contexts.delete(oldID)
    ctx.sessionID = newID
    contexts.set(newID, ctx)
    return true
  },

  updateDirectory(sessionID: SessionID, directory: string): boolean {
    const ctx = contexts.get(sessionID)
    if (!ctx) return false
    ctx.directory = directory
    return true
  },

  get directory() {
    return SessionContext.use().directory
  },

  get worktree() {
    return SessionContext.use().worktree
  },

  get project() {
    return SessionContext.use().project
  },

  get config() {
    return SessionContext.use().config
  },

  get workspaceID() {
    return SessionContext.use().workspaceID
  },

  containsPath(filepath: string) {
    const ctx = SessionContext.use()
    if (Filesystem.contains(ctx.directory, filepath)) return true
    if (ctx.worktree === "/") return false
    return Filesystem.contains(ctx.worktree, filepath)
  },

  bind<F extends (...args: any[]) => any>(fn: F): F {
    const ctx = SessionContext.use()
    return ((...args: any[]) => storage.run(ctx, () => fn(...args))) as F
  },
}
