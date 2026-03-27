import { SessionID, MessageID } from "@/session/schema"
import { SessionContext, type SessionContextShape } from "./context"
import { Session } from "."
import { SessionPrompt } from "./prompt"
import { SessionStatus } from "./status"
import { Log } from "@/util/log"
import { WorkspaceID } from "@/control-plane/schema"
import { Config } from "@/config/config"
import { ModelID, ProviderID } from "@/provider/schema"
import { PermissionNext } from "@/permission"
import { Bus } from "@/bus"
import { BusEvent } from "@/bus/bus-event"
import { MessageV2 } from "./message-v2"
import z from "zod"

const log = Log.create({ service: "session-manager" })

export namespace SessionManager {
  export const Event = {
    Started: BusEvent.define(
      "session.manager.started",
      z.object({
        sessionID: SessionID.zod,
        context: z.custom<SessionContextShape>(),
      }),
    ),
    Stopped: BusEvent.define(
      "session.manager.stopped",
      z.object({
        sessionID: SessionID.zod,
      }),
    ),
    Busy: BusEvent.define(
      "session.manager.busy",
      z.object({
        sessionID: SessionID.zod,
      }),
    ),
    Idle: BusEvent.define(
      "session.manager.idle",
      z.object({
        sessionID: SessionID.zod,
      }),
    ),
  }

  const activePrompts = new Map<SessionID, Promise<any>>()
  const abortControllers = new Map<SessionID, AbortController>()

  export async function start(input: {
    directory: string
    workspaceID?: WorkspaceID
    title?: string
    permission?: PermissionNext.Ruleset
    parentID?: SessionID
  }): Promise<Session.Info> {
    const ctx = await SessionContext.create({
      sessionID: SessionID.descending(),
      directory: input.directory,
      workspaceID: input.workspaceID,
    })

    const session = await SessionContext.provide(ctx.sessionID, async () => {
      return Session.createNext({
        directory: input.directory,
        parentID: input.parentID,
        title: input.title,
        permission: input.permission,
        workspaceID: input.workspaceID,
      })
    })

    SessionContext.updateSessionID(ctx.sessionID, session.id)
    SessionContext.updateDirectory(session.id, session.directory)

    Bus.publish(Event.Started, {
      sessionID: session.id,
      context: ctx,
    })

    log.info("session started", { sessionID: session.id, directory: session.directory })
    return session
  }

  export async function stop(sessionID: SessionID): Promise<void> {
    const abort = abortControllers.get(sessionID)
    if (abort) {
      abort.abort()
      abortControllers.delete(sessionID)
    }

    const pending = activePrompts.get(sessionID)
    if (pending) {
      await pending.catch(() => {})
      activePrompts.delete(sessionID)
    }

    await SessionContext.dispose(sessionID)
    Bus.publish(Event.Stopped, { sessionID })
    log.info("session stopped", { sessionID })
  }

  export async function prompt(input: {
    sessionID: SessionID
    parts: SessionPrompt.PromptInput["parts"]
    model?: {
      providerID: ProviderID
      modelID: ModelID
    }
    agent?: string
    noReply?: boolean
    system?: string
    variant?: string
  }): Promise<MessageV2.WithParts> {
    const { sessionID } = input

    const existing = activePrompts.get(sessionID)
    if (existing) {
      throw new Session.BusyError(sessionID)
    }

    const abort = new AbortController()
    abortControllers.set(sessionID, abort)

    const task = SessionContext.provide(sessionID, async () => {
      Bus.publish(Event.Busy, { sessionID })
      
      try {
        const result = await SessionPrompt.prompt({
          sessionID,
          parts: input.parts,
          model: input.model,
          agent: input.agent,
          noReply: input.noReply,
          system: input.system,
          variant: input.variant,
        })
        
        return result
      } finally {
        Bus.publish(Event.Idle, { sessionID })
        abortControllers.delete(sessionID)
        activePrompts.delete(sessionID)
      }
    })

    activePrompts.set(sessionID, task)
    return task
  }

  export function abort(sessionID: SessionID): void {
    SessionPrompt.cancel(sessionID)
    
    const abort = abortControllers.get(sessionID)
    if (abort) {
      abort.abort()
      abortControllers.delete(sessionID)
    }
    
    activePrompts.delete(sessionID)
    log.info("session aborted", { sessionID })
  }

  export function getStatus(sessionID: SessionID): SessionStatus.Info {
    const ctx = SessionContext.get(sessionID)
    if (!ctx) return { type: "idle" }
    return ctx.status
  }

  export function listActive(): SessionID[] {
    return SessionContext.list()
  }

  export function isActive(sessionID: SessionID): boolean {
    return SessionContext.has(sessionID)
  }

  export async function disposeAll(): Promise<void> {
    const sessions = SessionContext.list()
    await Promise.all(sessions.map((id) => stop(id)))
    log.info("all sessions disposed")
  }

  export async function withContext<R>(
    sessionID: SessionID,
    fn: () => R,
  ): Promise<R> {
    return SessionContext.provide(sessionID, fn)
  }

  export function getConfig(sessionID: SessionID): Config.Info | undefined {
    const ctx = SessionContext.get(sessionID)
    return ctx?.config
  }

  export async function reloadConfig(sessionID: SessionID): Promise<Config.Info> {
    const ctx = SessionContext.get(sessionID)
    if (!ctx) {
      throw new Error(`SessionContext not found: ${sessionID}`)
    }

    return SessionContext.provide(sessionID, async () => {
      ctx.config = await Config.get()
      return ctx.config
    })
  }
}
