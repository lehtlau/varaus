# Build: podman build -t varaus-backend packages/backend
FROM docker.io/library/eclipse-temurin:25-jdk AS build
WORKDIR /app
# Resolve dependencies in their own layer so source edits don't redownload them.
COPY gradlew settings.gradle build.gradle ./
COPY gradle gradle
RUN ./gradlew --no-daemon dependencies > /dev/null
COPY src src
RUN ./gradlew --no-daemon bootJar -x test \
 && find build/libs -name '*.jar' ! -name '*-plain.jar' -exec cp {} app.jar \;

FROM docker.io/library/eclipse-temurin:25-jre
RUN useradd --system --uid 10001 varaus
WORKDIR /app
COPY --from=build /app/app.jar app.jar
USER varaus
# Configure with env vars: DATABASE_URL, DATABASE_USERNAME, DATABASE_PASSWORD,
# SECRET_KEY, TOKEN_VALIDITY_DURATION, PROFILES (not "dev" in production), DDL_AUTO.
ENV PROFILES=prod DDL_AUTO=update
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
