const jwt = require('jsonwebtoken');


exports.authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (token == null) {
    return res.status(401).json({
      status: false,
      message: 'Authentication token is missing'
    });
  }


  

  jwt.verify(token, process.env.JWT_SECRET_ADMIN, (err, user) => {
    if (err) {
      return res.status(401).json({
        status: false,
        message: 'Token verification failed'
      });
    }

    console.log("user",user);
    if(!user.user.user_id){
        return res.status(401).json({
            status: false,
            message: 'Token verification failed'
          });
    }
    req.user = user.user;
    next(); 
  });
};
