# 🏗️ Executando Tarefas Automatizadas com Lambda Function e S3

Este repositório documenta um desafio do bootcamp **"GFT - Fundamentos de Cloud com AWS"**, da plataforma DIO, apresentando o desenvolvimento de um caso real de arquitetura orientada a eventos (*Event-Driven Architecture*), onde relatórios de vendas diárias em formato `.csv` são processados via computação *Serverless* e consolidados em um banco de dados.

Toda a infraestrutura foi implementada, testada e validada localmente utilizando o **LocalStack**.

## O cenário

Uma rede de lojas gera relatórios diários de vendas. O objetivo deste projeto é eliminar o processo manual de consolidação desses dados, o que pode ser realizado em três simples passos:
1. O gerente da loja realiza o upload de um arquivo `.csv` contendo as vendas do dia para um bucket do **Amazon S3**.
2. O upload dispara instantaneamente um evento que acorda uma função **AWS Lambda**.
3. A Lambda baixa o arquivo, processa suas linhas, calcula o faturamento total e armazena os dados consolidados no **Amazon DynamoDB** para consumo de dashboards de negócios.

## O Diagrama da Solução

```mermaid
graph LR
    Manager[👤 Gerente / Sistema] -->|1. Upload CSV| S3[🪣 Amazon S3: bucket-relatorios]
    S3 -->|2. Evento: ObjectCreated| Lambda[⚡ AWS Lambda: ProcessadorRelatorios]
    Lambda -->|3. Baixa e lê CSV| S3
    Lambda -->|4. Calcula faturamento total| Lambda
    Lambda -->|5. Salva dados consolidados| Dynamo[⚡ DynamoDB: Relatorios]

    style Manager fill:#ececff,stroke:#9370db,stroke-width:2px;
    style S3 fill:#3f7e44,stroke:#26542b,stroke-width:2px,color:#fff;
    style Lambda fill:#ff4400,stroke:#b33000,stroke-width:2px,color:#fff;
    style Dynamo fill:#7b1fa2,stroke:#4a148c,stroke-width:2px,color:#fff;
```

## Criando a solução no LocalStack

### 1. Criar o S3 e o DynamoBD
```bash
aws --endpoint-url=http://localhost:4566 s3 mb s3://bucket-relatorios

aws --endpoint-url=http://localhost:4566 dynamodb create-table \
    --table-name Relatorios \
    --attribute-definitions AttributeName=id,AttributeType=S \
    --key-schema AttributeName=id,KeyType=HASH \
    --provisioned-throughput ReadCapacityUnits=5,WriteCapacityUnits=5

```
### 2. Empacotar e criar a função Lambda
```bash
zip function.zip index.mjs

aws --endpoint-url=http://localhost:4566 lambda create-function \
    --function-name ProcessadorRelatorios \
    --runtime nodejs20.x \
    --zip-file fileb://function.zip \
    --handler index.handler \
    --role arn:aws:iam::000000000000:role/lambda-role
```
### 3. Configurar o bucket para disparar a Lambda
* A configuração do Lambda será feita por meio do arquivo ```notification.json```.
* Para aplicar ela no S3, basta rodar o comando:
```bash
aws --endpoint-url=http://localhost:4566 s3api put-bucket-notification-configuration \
    --bucket bucket-relatorios \
    --notification-configuration file://notificacao.json
```

## Executando a tarefa

### 1. Enviar os dados para o bucket S3
* O arquivo ```vendas.csv``` é o que será processado. Quando ele é enviado para o LocalStack e armazenado no bucket, a Lambda dispara e realiza todas as operações.

```bash
aws --endpoint-url=http://localhost:4566 s3 cp vendas.csv s3://bucket-relatorios/vendas.csv
```

### 2. Ver os logs
* Para conferir se tudo deu certo, basta imprimir os arquivos de log:
```bash
aws --endpoint-url=http://localhost:4566 logs describe-log-streams --log-group-name /aws/lambda/ProcessadorRelatorios
```
*  Os eventos de log também podem ser impressos na tela usando este comando ao invés do anterior:
```bash
aws --endpoint-url=http://localhost:4566 logs filter-log-events --log-group-name /aws/lambda/ProcessadorRelatorios
```

### 3. Opcional: ver no DynamoBD os dados que foram inseridos
* Também é possível conferir se as informações foram devidamente colocadas no banco de dados:
```bash
aws --endpoint-url=http://localhost:4566 dynamodb scan --table-name Relatorios
```
