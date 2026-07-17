import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { DynamoDBClient, PutItemCommand } from "@aws-sdk/client-dynamodb";

// Configuração para conectar no LocalStack
const localstackEndpoint = "http://localhost:4566";
const s3 = new S3Client({ endpoint: localstackEndpoint, region: "us-east-1", forcePathStyle: true });
const dynamo = new DynamoDBClient({ endpoint: localstackEndpoint, region: "us-east-1" });

export const handler = async (event) => {
    try {
        // Captura as informações do arquivo que disparou o evento
        const bucketName = event.Records[0].s3.bucket.name;
        const fileKey = event.Records[0].s3.object.key;
        
        console.log(`Novo arquivo detectado: ${fileKey} no bucket ${bucketName}`);

        // Baixa o arquivo do S3
        const s3Response = await s3.send(new GetObjectCommand({
            Bucket: bucketName,
            Key: fileKey
        }));

        const csvData = await s3Response.Body.transformToString();
        console.log("Conteúdo do arquivo recebido:\n", csvData);

        // Processa o CSV (Soma os valores das vendas)
        const linhas = csvData.split("\n").filter(linha => linha.trim() !== "");
        let totalVendas = 0;

        for (let i = 1; i < linhas.length; i++) {
            const [produto, quantidade, preco] = linhas[i].split(",");
            totalVendas += parseFloat(quantidade) * parseFloat(preco);
        }

        console.log(`Processamento concluído. Total Calculado: R$ ${totalVendas}`);

        // Salva o resultado consolidado no DynamoDB
        const idRelatorio = `relatorio-${Date.now()}`;
        await dynamo.send(new PutItemCommand({
            TableName: "RelatoriosProcessados",
            Item: {
                "id": { S: idRelatorio },
                "nome_arquivo": { S: fileKey },
                "total_faturamento": { N: totalVendas.toString() },
                "data_processamento": { S: new Date().toISOString() }
            }
        }));

        console.log(`Dados salvos com sucesso no DynamoDB com o ID: ${idRelatorio}`);
        
        return { statusCode: 200, body: "Sucesso!" };

    } 
    catch (error) {
        console.error("Erro crítico no processamento:", error);
        throw error;
    }
};