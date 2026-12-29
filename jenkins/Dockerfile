# Jenkins for LedgerAI, local use only: JDK 21 (for ./mvnw), Node 24 (for the frontend) and the Docker CLI
# (to build the images through the host's Docker, whose socket is mounted by docker-compose.jenkins.yml; no daemon here).
# docker-buildx gives `docker build` BuildKit, like on a developer's machine: without it, the deprecated builder runs.
FROM jenkins/jenkins:lts-jdk21
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl gnupg docker-cli docker-buildx docker-compose \
    && curl -fsSL https://deb.nodesource.com/setup_24.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*
USER jenkins
COPY plugins.txt /usr/share/jenkins/ref/plugins.txt
RUN jenkins-plugin-cli --plugin-file /usr/share/jenkins/ref/plugins.txt
