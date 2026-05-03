#!/bin/bash

/opt/mssql/bin/sqlservr &

echo "Esperando a que SQL Server inicie..."
sleep 30s

until /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P ${SA_PASSWORD} -C -Q "SELECT 1" &> /dev/null
do
  echo "Esperando a que SQL Server acepte conexiones..."
  sleep 5s
done

echo "Ejecutando script de inicialización..."
/opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P ${SA_PASSWORD} -C -I -i /usr/src/app/init.sql

echo "Base de datos inicializada correctamente."

wait $!