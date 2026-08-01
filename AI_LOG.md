# AI Collaboration Log

## Tool

Opencode (Deepseek v4 pro), used from the terminal for the whole build.

## How I worked

I pasted the assignment brief in almost verbatim, added a few lines about the stack and how I
wanted the frontend to feel, and asked for a plan before any code. I reviewed the plan, then let it
build. I kept my prompts short and let the tool make the small decisions, because arguing about
naming and file layout costs more time than it saves on an MVP.

I verified everything myself at the end rather than trusting the summary.

## Prompts

**1. the brief, pasted in, plus my own constraints.**

> build a full stack uptime monitor. it should periodically ping registered urls and show up or
> down state and response times. backend for metric logging and pinging api. frontend for the
> status dashboard. docker compose so the whole thing comes up with one command. scale is a few
> dozen urls checked every minute or so.
>
> for the ai log dont create it yet because this is the assignment for the company interview. i
> want you to just plan the building. the frontend should be visually pleasing yet simple which
> does the job in an exceptional way. talking about the stack you can use python fast api and for
> frontend use react so that the frontend also looks good. follow all the good coding principles
> and practices. use good design system and language suitable for this app.  sort out the core functionality and keep things simple
> but efficient without over engineering stuff yet following all the good coding practices.

It came back with a plan first rather than code, which is what I wanted. The plan explicitly cut
Celery, Redis, Alembic and auth as things that do not earn their place at this scale. I agreed and
told it to build.

**2.**

> don't maintain a changelog for this project.

## What it got right without being asked

The part that mattered most was the up or down rule. It made the check function never raise, so a
dns failure or a timeout becomes a stored down row with a readable reason instead of killing the
scheduled sweep. That is the whole reason an invalid url renders as down on the dashboard rather
than breaking the job. I did not have to ask for that.

It also ran a check immediately on create instead of waiting for the next sweep, which is what
makes the readme verification steps instant.

## Where I corrected it

**Bad sql on the first pass.** The first version of the list query used a cast with an inline
import and a from_statement construction that was hard to read. I told it to rewrite it. The second
version uses a window function for the last n checks per monitor and one grouped aggregate for the
24h stats, which is both cleaner and avoids n+1 queries.

**Broke the frontend typecheck.** It referenced process.env in vite.config.ts without node types
installed, so the build failed with TS2591. Rather than adding a types package for one line I had
it drop the env lookup and hardcode the dev proxy target.

**Tests could not import the app inside the container.** Missing pythonpath in pytest.ini. Small,
but it would have failed for whoever ran the suite.

**A log line printed Nonems.** Failed checks have no latency, and the log format assumed there
always was one.

**A test url that does not work from my network.** It picked httpstat.us/500 as the reachable but
unhealthy example in the readme. That host did not respond for me at all, which meant the readme
step would have looked like a dns failure instead of a 404. I swapped it for
example.com/does-not-exist, which reliably returns 404 and proves the same point.

**Dead space on the cards.** The card action buttons were hidden until hover but still took up
layout, so every card had an empty strip at the bottom. I had it make them permanently visible and
muted instead.

**Two cards with the same name.** Auto derived monitor names used only the hostname, so
example.com/does-not-exist showed up as example.com and collided with the seeded example.com card.
Now the derived name includes the path.

## On hallucinated libraries

It did not happen in this project. Every dependency it
reached for was real and the pinned versions installed cleanly on the first build. My guess is that
the stack here is boring on purpose. fastapi, sqlalchemy, httpx, apscheduler, react, vite, tailwind
and tanstack query are all extremely well documented, so there is not much room to invent
something.

The one thing it did invent was a chart. I asked for the latency graph and it wrote the svg by
hand instead of pulling in a charting dependency. I kept that, since one chart does not justify the
package.

## What I checked myself

- full teardown and rebuild from scratch, confirmed both seeded monitors reach the correct state
within about twelve seconds
- every readme verification step by hand, including the 404 case and the dns failure case
- the backend suite, fourteen tests passing
- the dashboard in a browser with the console open, no errors

