#!/bin/bash
cd /root/amizu/app; /root/exact/target/debug/contract fmt --uses app.contract 2>&1 | grep -v '^$' | tail -3 | cut -c1-600;  exact check ios > /tmp/ck.log 2>&1; grep -A6 '^error' /tmp/ck.log | grep -v 'doc  ' | cut -c1-600 | head -${1:-40}; tail -2 /tmp/ck.log | head -1
