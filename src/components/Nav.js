import React, { Component } from 'react';

class Nav extends Component {
    render() {
      return (
        <div className="nav">

            <div className="single-link">
            
            </div>
            <div className="link-box">
                <div className="link">
                    <a href="https://github.com/tanayv"><i className="fab fa-github"></i>GitHub</a>
                </div>
                <div className="link">
                    <a href="https://medium.com/@tanayvardhan"><i className="fab fa-medium"></i>Medium</a>
                </div>
                <div className="link">
                    <a href="https://dribbble.com/tanayv1"><i className="fab fa-dribbble"></i>Dribbble</a>
                </div>
                <div className="link">
                    <a href="https://open.spotify.com/user/tanayvardhan?si=e0ULHUqEQt6wBtqnyAXBbA"><i className="fab fa-spotify"></i>Spotify</a>
                </div>
            </div>
        </div>
      );
    }
  }
  
  export default Nav;