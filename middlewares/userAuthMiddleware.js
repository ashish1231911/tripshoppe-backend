const jwt =  require("jsonwebtoken")
const {errorHandler} = require("../utils/error")
const User =  require("../models/users")

 const authMiddleware = async (req, res, next) => {
    try {
        const Authorization = req.headers.Authorization || req.headers.authorization;
        
        if (!Authorization || !Authorization.startsWith('Bearer')) {
            return next(errorHandler(401, "Unauthorized - No token provided"));
        }

        const token = Authorization.split(" ")[1];
        
        // Verify JWT token
        const decoded = await new Promise((resolve, reject) => {
            jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
                if (err) reject(err);
                else resolve(user);
            });
        });

        // Find the current user in database
        const currentUser = await User.findOne({
            where: {
                user_id: decoded.id
            },
            attributes: { exclude: ['user_password'] } 
        });

        if (!currentUser) {
            return next(errorHandler(404, "User not found - Token may be invalid"));
        }

        
        req.user = {
            id: currentUser.user_id,
            email: currentUser.user_email,
            role: currentUser.user_role,
            name: `${currentUser.user_fname} ${currentUser.user_lname}`,
            ...currentUser.dataValues
        };
        
        next();
    } catch (error) {
        console.error('Auth middleware error:', error);
        
        if (error.name === 'TokenExpiredError') {
            return next(errorHandler(401, "Token expired"));
        } else if (error.name === 'JsonWebTokenError') {
            return next(errorHandler(403, "Invalid token"));
        }
        
        return next(errorHandler(500, "Authentication error"));
    }
};

module.exports ={
    authMiddleware
}