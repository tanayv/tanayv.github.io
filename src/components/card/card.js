import React, { Component } from 'react';
import './card.css'

class Card extends Component {

    render = () => (
        <div className="card">
            <div className="thumbnail"></div>
            <div className="info-text">
                <p className="skillset">{this.props.skillset}</p>
                <p className="heading">{this.props.heading}</p>
                <p className="synopsis">{this.props.synopsis}</p>
            </div>
        </div>
    )

}

export default Card