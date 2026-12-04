# ---- Build stage ----
FROM golang:1.25-alpine AS build

WORKDIR /src

# Cache dependencies: copy manifests first.
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /bin/taskpilot-server ./cmd/server

# ---- Run stage ----
FROM alpine:3.21

# Non-root runtime user.
RUN adduser -D -u 10001 app

COPY --from=build /bin/taskpilot-server /usr/local/bin/taskpilot-server

USER app
EXPOSE 8080

ENTRYPOINT ["taskpilot-server"]
