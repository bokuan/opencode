import { Hono } from "hono"
import { describeRoute, validator, resolver } from "hono-openapi"
import { spawn } from "child_process"
import z from "zod"
import { Instance } from "@/project/instance"
import { Shell } from "@/shell/shell"
import { Plugin } from "@/plugin"
import { lazy } from "@/util/lazy"

export const BashRoutes = lazy(() =>
  new Hono().post(
    "/",
    describeRoute({
      summary: "Execute bash command",
      description: "Execute a bash/shell command and return the output.",
      operationId: "bash.execute",
      responses: {
        200: {
          description: "Command executed",
          content: {
            "application/json": {
              schema: resolver(
                z.object({
                  stdout: z.string(),
                  stderr: z.string(),
                  exitCode: z.number().nullable(),
                }),
              ),
            },
          },
        },
        ...errors(400),
      },
    }),
    validator(
      "json",
      z.object({
        command: z.string().describe("The command to execute"),
        cwd: z.string().optional().describe("Working directory (defaults to instance directory)"),
        timeout: z.number().optional().default(60000).describe("Timeout in milliseconds"),
      }),
    ),
    async (c) => {
      const { command, cwd, timeout } = c.req.valid("json")
      const workdir = cwd || Instance.directory
      const shell = Shell.acceptable()

      const shellEnv = await Plugin.trigger(
        "shell.env",
        { cwd: workdir },
        { env: {} },
      )

      return new Promise<Response>((resolve, reject) => {
        const proc = spawn(command, {
          shell,
          cwd: workdir,
          env: {
            ...process.env,
            ...shellEnv.env,
          },
          stdio: ["ignore", "pipe", "pipe"],
          windowsHide: process.platform === "win32",
        })

        let stdout = ""
        let stderr = ""

        proc.stdout?.on("data", (chunk) => {
          stdout += chunk.toString()
        })

        proc.stderr?.on("data", (chunk) => {
          stderr += chunk.toString()
        })

        const timer = setTimeout(() => {
          proc.kill()
          stderr += "\nCommand timed out"
        }, timeout)

        proc.on("close", (code) => {
          clearTimeout(timer)
          resolve(
            c.json({
              stdout,
              stderr,
              exitCode: code,
            }),
          )
        })

        proc.on("error", (err) => {
          clearTimeout(timer)
          reject(err)
        })
      })
    },
  ),
)

function errors(...codes: number[]) {
  const result: Record<number, { description: string }> = {}
  for (const code of codes) {
    result[code] = { description: `Error ${code}` }
  }
  return result
}
