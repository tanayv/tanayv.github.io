import React, { Component } from 'react';
import { Link } from 'gatsby'
import './card.css'

class Card extends Component {

    render = () => (
        <div className="card-enclosure">
        <Link to={this.props.link}>
            <div className="card">
                <div className="thumbnail"></div>
                <div className="info-text">
                    <p className="skillset">{this.props.skillset}</p>
                    <p className="heading">{this.props.heading}</p>
                    <p className="synopsis">{this.props.synopsis}</p>
                </div>
            </div>
        </Link>
        </div>
    )

}

export default Card