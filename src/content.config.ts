import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import { SYMBOL_NAMES } from "./lib/symbols";

/**
 * Every entry has two depths: the frontmatter `summary` is what the home
 * page shows at a glance; the Markdown body is the full story on its own
 * page, for whoever wants to go further.
 */

const projects = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    status: z.enum(["activo", "publicado", "en desarrollo", "piloto", "próximamente"]),
    /** The strength this project proves. */
    strength: z.string(),
    summary: z.string(),
    /** Tecnologías, solo las que el proyecto ya usa. */
    stack: z.array(z.string()).default([]),
    repo: z.url().optional(),
    /** Dónde se puede abrir el proyecto, si es público. */
    site: z.url().optional(),
    /** Figura que forman los caracteres del lienzo al llegar al proyecto. */
    symbol: z.enum(SYMBOL_NAMES),
    order: z.number(),
  }),
});

const sections = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/sections" }),
  schema: ({ image }) => z.object({
    title: z.string(),
    summary: z.string(),
    /** Foto que acompaña al texto completo, en su ventana de lectura. */
    portrait: image().optional(),
    /** Etiqueta breve sobre el título. */
    kicker: z.string().optional(),
    repo: z.url().optional(),
    /** Una historia contada momento a momento: la figura de cada uno y lo que se lee debajo. */
    beats: z
      .array(
        z.object({
          figure: z.enum(SYMBOL_NAMES),
          lines: z.array(z.string()),
          /** La palabra técnica de lo que se acaba de leer, con su significado. */
          term: z.object({ word: z.string(), meaning: z.string() }).optional(),
          /** Un entreacto: la frase sola en el centro, sin título ni figura encima. */
          pause: z.boolean().default(false),
        }),
      )
      .default([]),
    /** Sección en cuya ventana de lectura va esta: no tiene escena propia. */
    partOf: z.string().optional(),
    /**
     * Lo que escribe la terminal al acabar la intro, toma a toma: de una a la
     * siguiente borra hasta lo que comparten. La última queda como título.
     */
    greeting: z.array(z.string()).default([]),
    /** Enlaces de contacto. */
    links: z.array(z.object({ label: z.string(), url: z.url() })).default([]),
    /** La sección va después de los proyectos y no antes. */
    afterProjects: z.boolean().default(false),
    /** Es el final de la página: al llegar, el lienzo vuelve al logo. */
    finale: z.boolean().default(false),
    order: z.number(),
  }),
});

export const collections = { projects, sections };
