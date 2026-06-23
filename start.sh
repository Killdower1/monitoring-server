#!/bin/bash
node server.js > log.txt 2>&1 &
echo "Server dijalankan di background. Cek log.txt untuk output."

