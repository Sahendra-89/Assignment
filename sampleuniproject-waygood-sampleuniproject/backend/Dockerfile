# ─────────────────────────────────────────────────────────────
# Dockerfile – Course Compass Backend
# ─────────────────────────────────────────────────────────────
#
# MULTI-STAGE BUILD
# ─────────────────
# Stage 1 (builder): Install ALL dependencies including devDeps,
#                    then prune to production-only before copying
#                    to the final image. This keeps the final
#                    image small (no devDeps, no npm cache).
#
# Stage 2 (runner):  Lightweight Node 20 Alpine image that only
#                    contains production code and dependencies.
#
# BUILD:
#   docker build -t course-compass-backend .
#
# RUN:
#   docker run -p 5000:5000 --env-file .env course-compass-backend
# ─────────────────────────────────────────────────────────────

# ══════════ Stage 1 – Build ══════════
FROM node:20-alpine AS builder

# Install dumb-init for proper signal forwarding in containers
RUN apk add --no-cache dumb-init

WORKDIR /app

# Copy dependency manifests first (leverages Docker layer cache)
COPY package*.json ./

# Install ALL deps (including devDeps needed for build steps)
RUN npm ci --include=dev

# Copy source code
COPY . .

# Prune devDependencies – leaves only production deps
RUN npm prune --omit=dev


# ══════════ Stage 2 – Production image ══════════
FROM node:20-alpine AS runner

# Security: run as non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Install dumb-init (PID 1 init process – handles signals properly)
RUN apk add --no-cache dumb-init

WORKDIR /app

# Copy pruned node_modules and source from builder
COPY --from=builder --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --from=builder --chown=appuser:appgroup /app .

# Create uploads & logs directories with correct permissions
RUN mkdir -p uploads logs && chown -R appuser:appgroup uploads logs

# Switch to non-root user
USER appuser

# Expose API port
EXPOSE 5000

# Health check – Docker will restart container if this fails
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:5000/health || exit 1

# Use dumb-init as entrypoint to handle signals gracefully
ENTRYPOINT ["dumb-init", "--"]

# Start the application
CMD ["node", "server.js"]
