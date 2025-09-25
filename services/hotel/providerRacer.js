class ProviderRacer {
    constructor() {
        this.providers = new Map();
    }

    // Register providers
    registerProvider(name, callFunction) {
        this.providers.set(name, callFunction);
    }

    // Main racing method - scales to any number of providers
    async raceProviders(providerConfigs, options = {}) {
        const { 
            timeoutMs = 10000, 
            returnOnFirstValid = true,
            validationFn = this.defaultValidation 
        } = options;

        if (providerConfigs.length === 0) {
            throw new Error('No providers configured');
        }

        // Create promises for all providers
        const providerPromises = providerConfigs.map(config => 
            this.createProviderPromise(config)
        );

        if (returnOnFirstValid) {
            return this.raceForFirstValid(providerPromises, timeoutMs, validationFn);
        } else {
            return this.getAllValidResults(providerPromises, validationFn);
        }
    }

    // Race for first valid result
    async raceForFirstValid(providerPromises, timeoutMs, validationFn) {
        return new Promise((resolve, reject) => {
            let completedCount = 0;
            let errors = [];
            let resolved = false;

            // Timeout handler
            const timeoutId = setTimeout(() => {
                if (!resolved) {
                    resolved = true;
                    reject(new Error(`Timeout: No provider returned valid results within ${timeoutMs}ms`));
                }
            }, timeoutMs);

            const handleResult = (result, providerName) => {
                if (resolved) return;

                if (validationFn(result)) {
                    console.log(`✅ ${providerName} won with valid result`);
                    resolved = true;
                    clearTimeout(timeoutId);
                    resolve({ data: result, provider: providerName, timestamp: Date.now() });
                } else {
                    console.log(`⚠️ ${providerName} returned invalid result`);
                    this.checkAllCompleted();
                }
            };

            const handleError = (error, providerName) => {
                console.log(`❌ ${providerName} failed:`, error.message);
                errors.push({ provider: providerName, error: error.message });
                this.checkAllCompleted();
            };

            const checkAllCompleted = () => {
                completedCount++;
                if (completedCount === providerPromises.length && !resolved) {
                    resolved = true;
                    clearTimeout(timeoutId);
                    reject(new Error(`All providers failed or returned invalid results. Errors: ${this.formatErrors(errors)}`));
                }
            };

            // Bind checkAllCompleted to this context
            this.checkAllCompleted = checkAllCompleted;

            // Start all provider promises
            providerPromises.forEach(({ promise, name }) => {
                promise
                    .then(result => handleResult(result, name))
                    .catch(error => handleError(error, name));
            });
        });
    }

    // Get all valid results (for comparison or fallback)
    async getAllValidResults(providerPromises, validationFn) {
        const promises = providerPromises.map(({ promise, name }) => 
            promise
                .then(result => ({ success: true, data: result, provider: name }))
                .catch(error => ({ success: false, error: error.message, provider: name }))
        );

        const results = await Promise.all(promises);
        const validResults = results.filter(r => r.success && validationFn(r.data));
        
        if (validResults.length === 0) {
            const errors = results.filter(r => !r.success);
            throw new Error(`No valid results from any provider. Errors: ${this.formatErrors(errors)}`);
        }

        return validResults;
    }

    // Create individual provider promise
    createProviderPromise(config) {
        const { name, params } = config;
        const providerFunction = this.providers.get(name);
        
        if (!providerFunction) {
            throw new Error(`Provider '${name}' not registered`);
        }

        return {
            name,
            promise: providerFunction(...params).catch(error => {
                throw new Error(`${name}: ${error.message}`);
            })
        };
    }

    // Default validation function
    defaultValidation(result) {
        if (!result) return false;
        if (Array.isArray(result) && result.length === 0) return false;
        if (typeof result === 'object' && Object.keys(result).length === 0) return false;
        return true;
    }

    // Format errors for logging
    formatErrors(errors) {
        return errors.map(e => `${e.provider}: ${e.error}`).join(', ');
    }
}

module.exports = ProviderRacer;