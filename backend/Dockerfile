# Multi-stage Dockerfile for Kuwy OCR Spring Boot Backend
FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /app

RUN apt-get update && apt-get install -y maven && rm -rf /var/lib/apt/lists/*

COPY pom.xml .
COPY src ./src

RUN mvn clean package -DskipTests

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app

# Install Tesseract and language packages
RUN apt-get update && apt-get install -y \
    tesseract-ocr \
    tesseract-ocr-eng \
    tesseract-ocr-osd \
    libtesseract-dev \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/target/kuwy-ocr-backend-1.0.0.jar app.jar
COPY src/main/resources/tessdata /usr/share/tesseract-ocr/5/tessdata

RUN groupadd --system kuwy && useradd --system --gid kuwy --create-home kuwy \
    && mkdir -p /home/kuwy/.kuwy-ocr/uploads \
    && chown -R kuwy:kuwy /app /home/kuwy

USER kuwy

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]

