const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// Xn+1​=(a⋅Xn​+c) mod m
class LCGGenerator {
    generateSequence(modulus, multiplier, increment, seed, count) {
        const sequence = [];
        const maxSteps = 100000000;
        const next = (x) => Number((BigInt(multiplier) * BigInt(x) + BigInt(increment)) % BigInt(modulus));
        let tortoise = next(seed);
        let hare = next(next(seed));
        let steps = 0;
        while (tortoise !== hare && steps <= maxSteps) {
            tortoise = next(tortoise);
            hare = next(next(hare));
            steps++;
        }
        let period = 0;
        let prefixLength = 0;
        if (steps > maxSteps) {
            period = modulus - 1;
        } else {
            prefixLength = 0;
            tortoise = seed;
            while (tortoise !== hare && prefixLength < maxSteps) {
                tortoise = next(tortoise);
                hare = next(hare);
                prefixLength++;
            }
            period = 1;
            hare = next(tortoise);
            while (tortoise !== hare && period < maxSteps) {
                hare = next(hare);
                period++;
            }
        }
        if (steps <= maxSteps && prefixLength > 0) {
            const prefixVals = [];
            let x = seed;
            for (let i = 0; i < prefixLength; i++) {
                prefixVals.push(x);
                x = next(x);
            }
            const cycleStart = x;
            throw new Error(
                `Послідовність невалідна: цикл не стартує з першого елемента. ` +
                `Після префікса довжини ${prefixLength} (${prefixVals.join(', ')}) ` +
                `послідовність входить у цикл довжини ${period}, що починається зі значення ${cycleStart}. ` +
                `Оскільки елементи префікса надалі не повторюються, така LCG-послідовність вважається невалідною.`
            );
        }
        let x = seed;
        sequence.push(x);
        for (let i = 0; i < count - 1; i++) {
            x = next(x);
            sequence.push(x);
        }
        return { sequence, period, prefixLength };
    }
}

function parseExpression(expression) {
    if (typeof expression === 'number') return expression;
    if (typeof expression !== 'string') return NaN;
    let expr = expression.replace(/\^/g, '**');
    try {
        const result = Function(`"use strict"; return (${expr})`)();
        return Number(result);
    } catch (e) {
        return NaN;
    }
}

const lcgService = new LCGGenerator();

app.post('/api/lcg/generate', async (req, res) => {
    try {
        let { modulus, multiplier, increment, seed, count } = req.body;
        modulus = parseExpression(modulus);
        multiplier = parseExpression(multiplier);
        increment = parseExpression(increment);
        seed = parseExpression(seed);
        if (count !== undefined) count = parseExpression(count);
        if (!modulus || !multiplier || increment === undefined || seed === undefined || !count) {
            return res.status(400).json({
                error: 'Всі параметри є обов\'язковими'
            });
        }
        if (modulus <= 0 || multiplier < 0 || increment < 0 || seed < 0 || count <= 0) {
            return res.status(400).json({
                error: 'Параметри повинні бути невід\'ємними числами'
            });
        }
        if (count > 100000) {
            return res.status(400).json({
                error: 'Максимальна кількість чисел для відображення: 100000'
            });
        }
        const result = lcgService.generateSequence(modulus, multiplier, increment, seed, count);
        res.json({
            sequence: result.sequence,
            period: result.period,
        });
    } catch (error) {
        console.error('Error generating sequence:', error);
        res.status(500).json({
            error: `${error.message}`
        });
    }
});

app.post('/api/lcg/generate-download', async (req, res) => {
    try {
        let { modulus, multiplier, increment, seed } = req.body;
        modulus = parseExpression(modulus);
        multiplier = parseExpression(multiplier);
        increment = parseExpression(increment);
        seed = parseExpression(seed);
        if (!modulus || !multiplier || increment === undefined || seed === undefined) {
            return res.status(400).json({
                error: 'Всі параметри є обов\'язковими'
            });
        }
        if (modulus <= 0 || multiplier < 0 || increment < 0 || seed < 0) {
            return res.status(400).json({
                error: 'Параметри повинні бути невід\'ємними числами'
            });
        }
        console.log('Generating file with params:', { modulus, multiplier, increment, seed });
        const result = lcgService.generateSequence(modulus, multiplier, increment, seed, 1);
        let content = '';
        content += 'Генератор псевдовипадкових чисел - Результати\n';
        content += `Дата генерації: ${new Date().toLocaleString('uk-UA')}\n`;
        content += `Параметри: m=${modulus}, a=${multiplier}, c=${increment}, X0=${seed}\n`;
        content += `Період: ${result.period}\n`;
        content += '='.repeat(50) + '\n\n';
        const next = (x) => Number((BigInt(multiplier) * BigInt(x) + BigInt(increment)) % BigInt(modulus));
        let x = seed;
        content += `X0: ${seed}\n`;
        const maxElements = Math.min(result.period + 5, 10000);
        for (let i = 1; i <= maxElements; i++) {
            x = next(x);
            content += `X${i}: ${x}\n`;
            if (x === seed && i >= result.period) {
                content += `\nКінець першого повного циклу на X${i}\n`;
                content += `Наступний елемент X${i+1} буде дорівнювати X1 = ${next(x)}\n`;
                break;
            }
        }
        content += '\n';
        content += `Період послідовності: ${result.period}\n`;
        content += `Послідовність є валідною: цикл починається з першого елемента X₀\n`;
        const filename = `lcg_sequence_${modulus}_${multiplier}_${increment}_${seed}_${new Date().toISOString().replace(/[:.]/g, '-')}.txt`;
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.send(content);
    } catch (error) {
        console.error('Error generating download:', error);
        res.status(500).json({
            error: `${error.message}`
        });
    }
});

app.get('/api/lcg/presets', (req, res) => {
    const presets = [
        { name: 'Варіант 6', modulus: 32767, multiplier: 8, increment: 8, seed: 64 }
    ];
    res.json(presets);
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.use((error, req, res, next) => {
    console.error('Unhandled error:', error);
    res.status(500).json({
        error: 'Внутрішня помилка сервера'
    });
});

const startServer = async () => {
    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
};

startServer().catch(console.error);

module.exports = app;