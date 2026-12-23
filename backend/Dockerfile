# syntax=docker/dockerfile:1
# Build stage: Maven wrapper + JDK 21. Dependencies are resolved first so this layer is cached until pom.xml changes.
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
# A Windows checkout can leave CRLF line endings in the wrapper, which the Linux shell rejects.
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw && ./mvnw -B -ntp dependency:go-offline
COPY src src
# Tests run in the CI pipeline (Jenkinsfile), not while building the image.
RUN ./mvnw -B -ntp package -DskipTests \
    && cp "$(ls target/*.jar | grep -v -- '-plain' | head -n 1)" app.jar

# Runtime stage: JRE only, non-root user.
FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S ledgerai && adduser -S ledgerai -G ledgerai
WORKDIR /app
COPY --from=build /app/app.jar app.jar
USER ledgerai
ENV SPRING_PROFILES_ACTIVE=docker \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
EXPOSE 8085
HEALTHCHECK --interval=10s --timeout=5s --start-period=40s --retries=10 \
  CMD wget -qO- http://localhost:8085/actuator/health | grep -q '"status":"UP"' || exit 1
ENTRYPOINT ["java", "-jar", "app.jar"]
