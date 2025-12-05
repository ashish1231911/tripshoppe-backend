const UserCommission = require("../../models/user_commission");
const { convertAmountToCents, convertCentsToAmount } = require("../../helpers/currency.helper");

const SERVICE_TYPES = [
    "transfer",
    "rental", 
    "flights",
    "insurance",
    "esim",
    "ferry",
    "hotel"
];

const COMMISSION_TYPES = {
    OPEROSE: "operose",    // Admin set commission
    PARENT: "parent",      // Parent agent commission
    OWN: "own"            // Agent's own commission
};

const COMMISSION_VALUE_TYPES = {
    FIXED: "fixed",
    PERCENTAGE: "percentage"
};

class CommissionService {
    
    /**
     * Get all commissions for an agent
     * @param {number} agentId - Agent ID
     * @param {string[]} commissionTypes - Filter by commission types (optional)
     * @param {string[]} services - Filter by services (optional)
     * @returns {Object} Formatted commission data
     */
    async getCommissions(agentId, commissionTypes = [], services = []) {
        console.log("reached here")
        try {
            console.log("test data",agentId,commissionTypes,services);
            const whereClause = { agent_id: agentId };

            if (commissionTypes && commissionTypes.length > 0) {
                whereClause.commission_type = commissionTypes;
            }

            if (services && services.length > 0) {
                whereClause.service = services;
            }

            console.log("data",whereClause);

            const commissions = await UserCommission.findAll({
                where: whereClause,
                attributes: [
                    "id",
                    "service", 
                    "commission_type",
                    "commission_value",
                    "commission_value_type",
                    "status"
                ],
                raw: true
            });

            return this._formatCommissionsResponse(commissions, commissionTypes);
        } catch (error) {
            throw new Error(`Failed to fetch commissions: ${error.message}`);
        }
    }

    /**
     * Get commission for specific service and type
     * @param {number} agentId - Agent ID
     * @param {string} service - Service type
     * @param {string} commissionType - Commission type
     * @returns {Object|null} Commission data or null if not found
     */
    async getCommissionByService(agentId, service, commissionType) {
        try {
            const commission = await UserCommission.findOne({
                where: {
                    agent_id: agentId,
                    service: service,
                    commission_type: commissionType
                },
                raw: true
            });

            if (!commission) {
                return this._getDefaultCommission(service, commissionType);
            }

            return {
                ...commission,
                commission_value: convertCentsToAmount(commission.commission_value)
            };
        } catch (error) {
            throw new Error(`Failed to fetch commission for service: ${error.message}`);
        }
    }

    /**
     * Set/Update commissions for an agent
     * @param {number} agentId - Agent ID
     * @param {Object[]} commissions - Array of commission objects
     * @param {string} defaultCommissionType - Default commission type if not specified
     * @returns {boolean} Success status
     */
    async setCommissions(agentId, commissions, defaultCommissionType = COMMISSION_TYPES.OWN) {
        try {
            for (const commission of commissions) {
                await this._upsertCommission(agentId, commission, defaultCommissionType);
            }
            return true;
        } catch (error) {
            throw new Error(`Failed to set commissions: ${error.message}`);
        }
    }

    /**
     * Set commission for a specific service
     * @param {number} agentId - Agent ID
     * @param {string} service - Service type
     * @param {Object} commissionData - Commission data
     * @returns {Object} Updated/Created commission
     */
    async setCommissionForService(agentId, service, commissionData) {
        try {
            const {
                commission_type = COMMISSION_TYPES.OWN,
                commission_value,
                commission_value_type = COMMISSION_VALUE_TYPES.FIXED,
                status = true
            } = commissionData;

            // Validate inputs
            this._validateCommissionData(service, commission_type, commission_value, commission_value_type);

            const existingCommission = await UserCommission.findOne({
                where: {
                    agent_id: agentId,
                    service: service,
                    commission_type: commission_type
                }
            });

            const commissionValueInCents = convertAmountToCents(commission_value);

            if (existingCommission) {
                await existingCommission.update({
                    commission_value: commissionValueInCents,
                    commission_value_type: commission_value_type,
                    status: status
                });
                return existingCommission;
            } else {
                return await UserCommission.create({
                    agent_id: agentId,
                    service: service,
                    commission_type: commission_type,
                    commission_value: commissionValueInCents,
                    commission_value_type: commission_value_type,
                    status: status
                });
            }
        } catch (error) {
            throw new Error(`Failed to set commission for service: ${error.message}`);
        }
    }

    /**
     * Calculate commission amount for a service
     * @param {number} agentId - Agent ID
     * @param {string} service - Service type
     * @param {number} baseAmount - Base amount to calculate commission on
     * @param {string} commissionType - Commission type (optional)
     * @returns {Object} Commission calculation result
     */
    async calculateCommission(agentId, service, baseAmount, commissionType = null) {
        try {
          if (typeof baseAmount !== 'number') {
            baseAmount = parseFloat(baseAmount);
            if (isNaN(baseAmount)) {
                throw new Error(`baseAmount must be a valid number. Received: ${baseAmount}`);
            }
          }

          console.log(`[calculateCommission] Starting calculation for agentId: ${agentId}, service: ${service}, baseAmount: ${baseAmount}, commissionType: ${commissionType}`);
      
          console.log("agent id",agentId);
          const commissions = await this.getCommissions(agentId);
          console.log(`[calculateCommission] Fetched commissions:`, commissions);
      
          const result = {
            baseAmount: baseAmount,
            totalCommission: 0,
            finalAmount: baseAmount,
            breakdown: []
          };
      
          // Calculate in priority order: leamigo -> parent -> own
          const typesToCheck = commissionType 
            ? [commissionType] 
            : [COMMISSION_TYPES.OPEROSE, COMMISSION_TYPES.PARENT, COMMISSION_TYPES.OWN];
      
          console.log(`[calculateCommission] Commission types to check:`, typesToCheck);
      
          for (const type of typesToCheck) {
            console.log(`[calculateCommission] Checking commission type: ${type} for service: ${service}`);
            
            const commissionData = this._findCommissionInResponse(commissions, service, type);
            
            if (commissionData && commissionData.status) {
              console.log(`[calculateCommission] Found active commission for type '${type}':`, commissionData);
              
              const commissionAmount = this._calculateCommissionAmount(
                baseAmount, 
                commissionData.commission_value, 
                commissionData.commission_value_type
              );
      
              console.log(`[calculateCommission] Calculated commission amount for '${type}': ${commissionAmount}`);
      
              result.breakdown.push({
                type: type,
                value: commissionData.commission_value,
                valueType: commissionData.commission_value_type,
                amount: commissionAmount
              });
      
              result.totalCommission += commissionAmount;
            } else {
              console.log(`[calculateCommission] No active commission found for type '${type}'`);
            }
          }
      
          console.log("amount",baseAmount,result.totalCommission);
          result.finalAmount = baseAmount + result.totalCommission;
          result.finalAmount = Math.round(result.finalAmount * 100) / 100
          console.log(`[calculateCommission] Final result:`, result);
      
          return result;
        } catch (error) {
          console.error(`[calculateCommission] Error occurred: ${error.message}`, error.stack);
          throw new Error(`Failed to calculate commission: ${error.message}`);
        }
      }

    /**
     * Toggle commission status (active/inactive)
     * @param {number} commissionId - Commission ID
     * @param {number} agentId - Agent ID
     * @returns {Object} Updated commission
     */
    async toggleCommissionStatus(commissionId, agentId) {
        try {
            const commission = await UserCommission.findOne({
                where: { 
                    id: commissionId, 
                    agent_id: agentId 
                }
            });

            if (!commission) {
                throw new Error("Commission not found");
            }

            commission.status = !commission.status;
            await commission.save();

            return {
                ...commission.toJSON(),
                commission_value: convertCentsToAmount(commission.commission_value)
            };
        } catch (error) {
            throw new Error(`Failed to toggle commission status: ${error.message}`);
        }
    }

    /**
     * Delete commission
     * @param {number} commissionId - Commission ID
     * @param {number} agentId - Agent ID
     * @returns {boolean} Success status
     */
    async deleteCommission(commissionId, agentId) {
        try {
            const deleted = await UserCommission.destroy({
                where: {
                    id: commissionId,
                    agent_id: agentId
                }
            });

            return deleted > 0;
        } catch (error) {
            throw new Error(`Failed to delete commission: ${error.message}`);
        }
    }

    /**
     * Get commission summary for agent
     * @param {number} agentId - Agent ID
     * @returns {Object} Commission summary
     */
    async getCommissionSummary(agentId) {
        try {
            const commissions = await this.getCommissions(agentId);
            
            const summary = {
                totalCommissions: 0,
                activeCommissions: 0,
                byType: {},
                byService: {}
            };

            // Count commissions by type
            Object.values(COMMISSION_TYPES).forEach(type => {
                const typeCommissions = commissions[type] || [];
                summary.byType[type] = {
                    total: typeCommissions.length,
                    active: typeCommissions.filter(c => c.status).length
                };
                summary.totalCommissions += typeCommissions.length;
                summary.activeCommissions += summary.byType[type].active;
            });

            // Count commissions by service
            SERVICE_TYPES.forEach(service => {
                summary.byService[service] = {
                    total: 0,
                    active: 0,
                    types: []
                };

                Object.values(COMMISSION_TYPES).forEach(type => {
                    const typeCommissions = commissions[type] || [];
                    const serviceCommission = typeCommissions.find(c => c.service === service);
                    
                    if (serviceCommission) {
                        summary.byService[service].total++;
                        summary.byService[service].types.push(type);
                        if (serviceCommission.status) {
                            summary.byService[service].active++;
                        }
                    }
                });
            });

            return summary;
        } catch (error) {
            throw new Error(`Failed to get commission summary: ${error.message}`);
        }
    }

    // Private helper methods

    _formatCommissionsResponse(commissions, commissionTypes, agentId) {
        console.log("data",commissions);
        const formatted = commissions.map(c => ({
            ...c,
            commission_value: convertCentsToAmount(c.commission_value),
            status: Boolean(c.status)
        }));

        const responseData = {};

        if (commissionTypes.length === 0 || commissionTypes.includes(COMMISSION_TYPES.OWN)) {
            const ownCommissions = formatted.filter(c => c.commission_type === COMMISSION_TYPES.OWN);
            
            // If no own commissions found, create default commissions for all services
            if (ownCommissions.length === 0) {
                responseData.own = SERVICE_TYPES.map(service => 
                    this._getDefaultCommission(service, COMMISSION_TYPES.OWN)
                );
            } else {
                // Fill missing services with default commissions
                responseData.own = SERVICE_TYPES.map(service => {
                    const found = ownCommissions.find(c => c.service === service);
                    return found || this._getDefaultCommission(service, COMMISSION_TYPES.OWN);
                });
            }
        }

        if (commissionTypes.length === 0 || commissionTypes.includes(COMMISSION_TYPES.OPEROSE)) {
            const operoseCommissions = formatted.filter(c => c.commission_type === COMMISSION_TYPES.OPEROSE);
            
            // Always provide all services for leamigo with defaults for missing ones
            responseData.operose = SERVICE_TYPES.map(service => {
                const found = operoseCommissions.find(c => c.service === service);
                return found || this._getDefaultCommission(service, COMMISSION_TYPES.OPEROSE);
            });
        }

        if (commissionTypes.length === 0 || commissionTypes.includes(COMMISSION_TYPES.PARENT)) {
            const parentCommissions = formatted.filter(c => c.commission_type === COMMISSION_TYPES.PARENT);
            
            // If no parent commissions found, create default commissions for all services
            if (parentCommissions.length === 0) {
                responseData.parent = SERVICE_TYPES.map(service => 
                    this._getDefaultCommission(service, COMMISSION_TYPES.PARENT)
                );
            } else {
                // Fill missing services with default commissions
                responseData.parent = SERVICE_TYPES.map(service => {
                    const found = parentCommissions.find(c => c.service === service);
                    return found || this._getDefaultCommission(service, COMMISSION_TYPES.PARENT);
                });
            }
        }

        return responseData;
    }

    _getDefaultCommission(service, commissionType = COMMISSION_TYPES.OPEROSE) {
        return {
            id: null,
            service: service,
            commission_type: commissionType,
            commission_value: 0,
            commission_value_type: COMMISSION_VALUE_TYPES.FIXED,
            status: false
        };
    }

    async _upsertCommission(agentId, commission, defaultCommissionType) {
        const commissionType = commission.commission_type || defaultCommissionType;
        
        // Validate commission data
        this._validateCommissionData(
            commission.service,
            commissionType,
            commission.commission_value,
            commission.commission_value_type
        );

        if (commission.id) {
            // Update existing commission
            const updateData = {
                commission_value: convertAmountToCents(commission.commission_value),
                commission_value_type: commission.commission_value_type
            };

            if (typeof commission.status !== "undefined") {
                updateData.status = commission.status;
            }

            await UserCommission.update(updateData, {
                where: { 
                    id: commission.id, 
                    agent_id: agentId 
                }
            });
        } else {
            // Create new commission (only if it has value or is own type)
            if (commissionType === COMMISSION_TYPES.OWN || commission.commission_value > 0) {
                await UserCommission.create({
                    agent_id: agentId,
                    service: commission.service,
                    commission_type: commissionType,
                    commission_value: convertAmountToCents(commission.commission_value),
                    commission_value_type: commission.commission_value_type,
                    status: commission.status !== undefined ? commission.status : true
                });
            }
        }
    }

    _validateCommissionData(service, commissionType, commissionValue, commissionValueType) {
        if (!SERVICE_TYPES.includes(service)) {
            throw new Error(`Invalid service type: ${service}`);
        }

        if (!Object.values(COMMISSION_TYPES).includes(commissionType)) {
            throw new Error(`Invalid commission type: ${commissionType}`);
        }

        if (typeof commissionValue !== 'number' || commissionValue < 0) {
            throw new Error('Commission value must be a non-negative number');
        }

        if (!Object.values(COMMISSION_VALUE_TYPES).includes(commissionValueType)) {
            throw new Error(`Invalid commission value type: ${commissionValueType}`);
        }

        // No limit on percentage values - agents can set any percentage they want
    }

    _calculateCommissionAmount(baseAmount, commissionValue, commissionValueType) {
        let amount;
        if (commissionValueType === COMMISSION_VALUE_TYPES.PERCENTAGE) {
            amount = (baseAmount * commissionValue) / 100;
        } else {
            amount = commissionValue;
        }
    
        // Round to 2 decimal places
        return Math.round(amount * 100) / 100;
    }

    _findCommissionInResponse(commissionsResponse, service, commissionType) {
        const commissions = commissionsResponse[commissionType] || [];
        return commissions.find(c => c.service === service);
    }
}

module.exports = new CommissionService();